"use client";

import { useState, useEffect, useCallback, useRef, useMemo } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { cashierDAO } from "../DAO/cashier.dao";
import type { ShiftDataDTO as ShiftData } from "../DTO/cashier.dto";
import type { Product } from "@/interface/api";
import { useCartStore } from "@/store/useCartStore";
import { useAuthStore } from "@/store/authStore";
import { broadcastCustomerDisplayState, listenForCustomerDisplayRequests } from "@/service/customerDisplay.service";
import { useBarcodeScanner } from "./useBarcodeScanner";

const PRODUCTS_PER_PAGE = 50;

export function useCashierPage() {
  const { user: currentUser, isHydrated } = useAuthStore();
  const {
    cart,
    addToCart,
    decreaseQty,
    removeFromCart,
    clearCart,
    toggleUnitChoice,
    selectedMember,
    setSelectedMember,
    setQty,
    setCustomPrice,
    heldCarts,
    holdCurrentCart,
    loadHeldCarts,
  } = useCartStore();

  const queryClient = useQueryClient();
  const [searchQuery, setSearchQuery] = useState("");
  const [committedSearch, setCommittedSearch] = useState("");
  const [extraProducts, setExtraProducts] = useState<Product[]>([]);
  const [loadingMore, setLoadingMore] = useState(false);
  const [hasMoreExtra, setHasMoreExtra] = useState<boolean | null>(null);

  const [showPaymentModal, setShowPaymentModal] = useState(false);
  const [showReceipt, setShowReceipt] = useState(false);
  const [showOpenShiftModal, setShowOpenShiftModal] = useState(false);
  const [showProductModal, setShowProductModal] = useState(false);
  const [showClearConfirm, setShowClearConfirm] = useState(false);
  const [editingPriceId, setEditingPriceId] = useState<number | null>(null);
  const [tempPrice, setTempPrice] = useState<string>("");
  const [lastTransaction, setLastTransaction] = useState<any | null>(null);
  const [scanAlert, setScanAlert] = useState<string | null>(null);

  const searchInputRef = useRef<HTMLInputElement>(null);
  const debounceTimer = useRef<any>(null);
  const pageRef = useRef(1);
  const isFilteredRef = useRef(false);

  const [staleShiftInfo, setStaleShiftInfo] = useState<{ isStale: boolean; shift: ShiftData | null; hoursOpen: number } | null>(null);
  const [showStaleShiftModal, setShowStaleShiftModal] = useState(false);

  const shiftQuery = useQuery({
    queryKey: ["cashier-active-shift", currentUser?.id ?? null],
    enabled: isHydrated && !!currentUser,
    staleTime: 60 * 1000,
    queryFn: async () => {
      const res = await cashierDAO.getActiveShift();
      if (res.success && res.data) {
        const staleRes = await cashierDAO.checkStaleShift();
        return {
          shift: res.data,
          staleInfo: staleRes?.isStale ? staleRes : null,
        };
      }
      return { shift: null as ShiftData | null, staleInfo: null };
    },
  });

  const activeShift = shiftQuery.data?.shift ?? null;

  useEffect(() => {
    const stale = shiftQuery.data?.staleInfo ?? null;
    setStaleShiftInfo(stale);
    if (stale?.isStale) {
      setShowStaleShiftModal(true);
    }
  }, [shiftQuery.data?.staleInfo]);

  const checkShift = useCallback(async () => {
    await queryClient.invalidateQueries({ queryKey: ["cashier-active-shift"] });
  }, [queryClient]);

  const productsQuery = useQuery({
    queryKey: ["cashier-products", committedSearch],
    staleTime: 2 * 60 * 1000,
    queryFn: async () => {
      const res = await cashierDAO.getProducts(
        committedSearch || undefined,
        1,
        PRODUCTS_PER_PAGE
      );
      if (res.success && res.data) {
        return {
          products: (res.data.products || []) as Product[],
          hasMore: res.data.hasMore !== false,
        };
      }
      return { products: [] as Product[], hasMore: false };
    },
  });

  const page1Products = productsQuery.data?.products ?? [];
  const loading = productsQuery.isLoading || productsQuery.isFetching;
  const hasMore = hasMoreExtra ?? (productsQuery.data?.hasMore ?? true);

  const products = useMemo(() => {
    if (extraProducts.length === 0) return page1Products;
    const existingIds = new Set(page1Products.map((p) => p.id));
    const dedupedExtra = extraProducts.filter((p) => !existingIds.has(p.id));
    return [...page1Products, ...dedupedExtra];
  }, [page1Products, extraProducts]);

  const fetchProducts = useCallback(
    async (q?: string) => {
      const normalized = (q ?? "").trim();
      isFilteredRef.current = Boolean(normalized);
      pageRef.current = 1;
      setExtraProducts([]);
      setHasMoreExtra(null);
      if (normalized !== committedSearch) {
        setCommittedSearch(normalized);
      } else {
        await queryClient.invalidateQueries({
          queryKey: ["cashier-products", normalized],
        });
      }
    },
    [committedSearch, queryClient]
  );

  const loadMoreProducts = useCallback(async () => {
    if (loadingMore || !hasMore) return;
    setLoadingMore(true);
    const nextPage = pageRef.current + 1;
    try {
      const res = await cashierDAO.getProducts(
        committedSearch || undefined,
        nextPage,
        PRODUCTS_PER_PAGE
      );
      if (res.success && res.data) {
        const newProducts = (res.data.products || []) as Product[];
        setExtraProducts((prev) => {
          const existingIds = new Set([
            ...page1Products.map((p) => p.id),
            ...prev.map((p) => p.id),
          ]);
          const filteredNew = newProducts.filter((p) => !existingIds.has(p.id));
          return [...prev, ...filteredNew];
        });
        setHasMoreExtra(newProducts.length >= PRODUCTS_PER_PAGE && res.data.hasMore !== false);
        pageRef.current = nextPage;
      }
    } catch (err) {
      console.error("Gagal memuat lebih banyak produk:", err);
    } finally {
      setLoadingMore(false);
    }
  }, [loadingMore, hasMore, committedSearch, page1Products]);

  const membersQuery = useQuery({
    queryKey: ["cashier-members"],
    staleTime: 5 * 60 * 1000,
    queryFn: async () => {
      const res = await cashierDAO.getMembers();
      return res.success && res.data ? res.data : [];
    },
  });

  const members = membersQuery.data ?? [];

  const activeCart = cart || [];

  const totalNormal = activeCart.reduce((sum: number, item: any) => {
    const isBig = item.unit_choice === "big" && item.price_big > 0;
    const isMemberPrice = !isBig && selectedMember && item.price_member > 0;
    const hargaSatuan =
      item.custom_price != null && item.custom_price > 0
        ? item.custom_price
        : isBig
        ? item.price_big
        : isMemberPrice
        ? item.price_member
        : item.price;
    return sum + hargaSatuan * item.qty;
  }, 0);
  const discountAmount = 0;
  const grandTotal = Math.max(0, totalNormal - discountAmount);

  const getCurrentDisplayPayload = useCallback(() => {
    return {
      cart: activeCart.map((item: any) => ({
        id: item.id,
        name: item.name,
        price: item.price,
        price_big: item.price_big || 0,
        price_member: item.price_member || 0,
        qty: item.qty,
        unit: item.unit || "pcs",
        unit_big: item.unit_big || "",
        unit_choice: item.unit_choice || "small",
        custom_price: item.custom_price,
      })),
      totalNormal,
      discountAmount,
      grandTotal,
      selectedMember,
      lastTransaction,
      isPaying: showPaymentModal,
    };
  }, [activeCart, totalNormal, discountAmount, grandTotal, selectedMember, lastTransaction, showPaymentModal]);

  useEffect(() => {
    broadcastCustomerDisplayState(getCurrentDisplayPayload());
  }, [getCurrentDisplayPayload]);

  useEffect(() => {
    const channel = listenForCustomerDisplayRequests(getCurrentDisplayPayload);
    return () => {
      if (channel) channel.close();
    };
  }, [getCurrentDisplayPayload]);


  const handleBarcodeScan = useCallback((barcode: string) => {
    if (!barcode || !barcode.trim()) return;
    const cleanBarcode = barcode.trim();

    if (debounceTimer.current) {
      clearTimeout(debounceTimer.current);
    }
    if (searchInputRef.current) searchInputRef.current.value = "";
    setSearchQuery("");

    cashierDAO
      .getProductByBarcode(cleanBarcode)
      .then((res) => {
        if (res.success && res.data) {
          addToCart(res.data, "small");
        } else {
          setScanAlert(`Produk dengan barcode "${cleanBarcode}" tidak ditemukan!`);
          setTimeout(() => setScanAlert(null), 3500);
        }
      })
      .catch(() => {
        setScanAlert(`Produk dengan barcode "${cleanBarcode}" tidak ditemukan!`);
        setTimeout(() => setScanAlert(null), 3500);
      })
      .finally(() => {
        if (searchInputRef.current) searchInputRef.current.value = "";
        setSearchQuery("");
        if (isFilteredRef.current) {
          fetchProducts("");
        }
      });
  }, [addToCart, fetchProducts]);

  useBarcodeScanner({
    onScan: handleBarcodeScan,
    enabled: activeShift?.status === "open" && !showPaymentModal && !showOpenShiftModal,
  });

  const handleSearchKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter") {
      e.preventDefault();
      if (debounceTimer.current) {
        clearTimeout(debounceTimer.current);
      }
      const query = (searchInputRef.current?.value || searchQuery)?.trim();
      if (!query) return;
      if (searchInputRef.current) searchInputRef.current.value = "";
      setSearchQuery("");
      handleBarcodeScan(query);
    }
  };

  const triggerSearch = (q: string) => {
    setSearchQuery(q);
    fetchProducts(q);
  };

  return {
    currentUser,
    isHydrated,
    cart: activeCart,
    addToCart,
    decreaseQty,
    removeFromCart,
    clearCart,
    toggleUnitChoice,
    selectedMember,
    setSelectedMember,
    setQty,
    setCustomPrice,
    products,
    loading,
    loadingMore,
    hasMore,
    loadMoreProducts,
    searchQuery,
    setSearchQuery,
    triggerSearch,
    refetch: fetchProducts,
    isShiftActive: !!activeShift,
    checkShift,
    members,
    showPaymentModal,
    setShowPaymentModal,
    showReceipt,
    setShowReceipt,
    lastTransaction,
    setLastTransaction,
    showOpenShiftModal,
    setShowOpenShiftModal,
    showProductModal,
    setShowProductModal,
    showClearConfirm,
    setShowClearConfirm,
    editingPriceId,
    setEditingPriceId,
    tempPrice,
    setTempPrice,
    searchInputRef,
    debounceTimer,
    totalNormal,
    discountAmount,
    grandTotal,
    heldCarts,
    holdCurrentCart,
    loadHeldCarts,
    handleSearchKeyDown,
    scanAlert,
    setScanAlert,
    staleShiftInfo,
    showStaleShiftModal,
    setShowStaleShiftModal,
  };
}
