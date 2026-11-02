"use client";

import React, { useState } from "react";
import Image from "next/image";
import { shouldBypassImageOptimization } from "@/lib/image-source";
import Link from "next/link";
import {
  ArrowRight,
  Check,
  Lock,
  Minus,
  Package,
  Plus,
  ShoppingBag,
  Star,
  Trash2,
} from "lucide-react";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetTitle,
} from "@/components/ui/sheet";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
import { useStore } from "@/lib/store-context";
import { AccountModal } from "@/components/AccountModal";
import { CurrencyConverterModal } from "@/components/CurrencyConverterModal";
import { ItemCustomizerSelector } from "@/components/ItemCustomizerSelector";
import type { AtelierColor } from "@/lib/products";

export function GlobalModals() {
  const {
    catalog,
    catalogLoaded,
    showToast,
    cart,
    cartCount,
    subtotal,
    formatPrice,
    cartOpen,
    setCartOpen,
    changeQuantity,
    removeFromCart,
    addToCart,
    toast,
    selectedProduct,
    setSelectedProduct,
    orderTrackingOpen,
    setOrderTrackingOpen,
    sizeGuideOpen,
    setSizeGuideOpen,
    checkoutModalOpen,
    setCheckoutModalOpen,
    user,
    isAuthenticated,
    setAccountModalOpen,
    setAccountModalTab,
    isCartSyncing,
    currencyConverterModalOpen,
    setCurrencyConverterModalOpen,
  } = useStore();

  const [modalSize, setModalSize] = useState("");
  const [modalColor, setModalColor] = useState<AtelierColor>("Cognac");
  const [modalLeather, setModalLeather] = useState<string>("Full-Grain");
  const [modalShape, setModalShape] = useState<string>("The Classic");
  const [modalMonogram, setModalMonogram] = useState<string>("");
  const [modalQuantity, setModalQuantity] = useState(1);

  // Tracking modal form
  const [trackingCode, setTrackingCode] = useState("");
  const [trackingResult, setTrackingResult] = useState<string | null>(null);

  // Checkout modal form
  const [checkoutBusy, setCheckoutBusy] = useState(false);
  const [checkoutWait, setCheckoutWait] = useState(0);
  React.useEffect(()=>{if(!checkoutWait)return;const timer=setTimeout(()=>setCheckoutWait(v=>Math.max(0,v-1)),1000);return()=>clearTimeout(timer);},[checkoutWait]);
  const [checkoutForm, setCheckoutForm] = useState({
    name: "",
    email: "",
    address: "",
    city: "",
    state: "",
    zip: "",
    country: "",
  });
  const [checkoutTouched, setCheckoutTouched] = useState<Record<keyof typeof checkoutForm, boolean>>({
    name: false,
    email: false,
    address: false,
    city: false,
    state: false,
    zip: false,
    country: false,
  });

  const resetQuickViewOptions = () => {
    setModalSize("");
    setModalColor("Cognac");
    setModalLeather("Full-Grain");
    setModalShape("The Classic");
    setModalMonogram("");
    setModalQuantity(1);
  };

  const updateCheckoutField = (field: keyof typeof checkoutForm, value: string) => {
    setCheckoutTouched((current) => ({ ...current, [field]: true }));
    setCheckoutForm((current) => ({ ...current, [field]: value }));
  };

  // The saved profile only provides checkout defaults. Customers can correct
  // delivery details for this order without changing their account profile.
  const activeName = checkoutTouched.name ? checkoutForm.name : user?.name || checkoutForm.name;
  const activeEmail = checkoutTouched.email ? checkoutForm.email : user?.email || checkoutForm.email;
  const activeAddress = checkoutTouched.address ? checkoutForm.address : user?.shippingAddress?.street || checkoutForm.address;
  const activeCity = checkoutTouched.city ? checkoutForm.city : user?.shippingAddress?.city || checkoutForm.city;
  const activeZip = checkoutTouched.zip ? checkoutForm.zip : user?.shippingAddress?.postalCode || checkoutForm.zip;
  const activeCountry = checkoutTouched.country ? checkoutForm.country : user?.shippingAddress?.country || checkoutForm.country;

  const handleTrackOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!trackingCode.trim()) return;
    try {
      const response = await fetch(`/api/orders?id=${encodeURIComponent(trackingCode.trim())}`);
      const data = await response.json();
      if (!response.ok) throw new Error(data.error);
      const order = data.orders?.[0];
      setTrackingResult(order ? `${order.id}: ${order.status}${order.trackingCode ? ` · Tracking: ${order.trackingCode}` : " · Shipment reference will be added after dispatch."}` : "No matching order was found in your account. Please contact our team if you checked out as a guest.");
    } catch (error) { setTrackingResult(error instanceof Error ? error.message : "Unable to retrieve tracking. Please try again."); }
  };

  const handleCompleteOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if(checkoutWait)return;
    setCheckoutBusy(true);

    try {
      const fingerprint=JSON.stringify({items:cart.map(({id,size,quantity,color,leather,shape,monogram,designReference})=>({id,size,quantity,color,leather,shape,monogram,designReference})),email:activeEmail,shippingAddress:{fullName:activeName,street:activeAddress,city:activeCity,postalCode:activeZip,country:activeCountry}});
      let requestId=crypto.randomUUID();
      try{const saved=JSON.parse(localStorage.getItem("dioka_checkout_attempt")||"null");if(saved?.fingerprint===fingerprint)requestId=saved.id;else localStorage.setItem("dioka_checkout_attempt",JSON.stringify({fingerprint,id:requestId}));}catch{}
      const res = await fetch("/api/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json", "Idempotency-Key": requestId },
        body: JSON.stringify({
          items: cart,
          email: activeEmail,
          subtotal,
          total: subtotal,
          currency: "USD",
          shippingAddress: {
            fullName: activeName,
            street: activeAddress,
            city: activeCity,
            postalCode: activeZip,
            country: activeCountry,
          },
        }),
      });

      const data = await res.json();
      if(!res.ok||!data.url){if(res.headers.get("X-Checkout-Reset"))try{localStorage.removeItem("dioka_checkout_attempt")}catch{}const seconds=Number(res.headers.get("Retry-After")||0);if(seconds)setCheckoutWait(Math.min(60,seconds+Math.floor(Math.random()*4)));throw new Error(data.error||"Unable to start secure checkout.");}
      try { localStorage.setItem("dioka_checkout_session", data.sessionId); } catch {}
      window.location.assign(data.url);
    } catch (error) {
      showToast(error instanceof Error ? error.message : "Checkout is unavailable. Your bag has been kept.");
    } finally { setCheckoutBusy(false); }
  };

  return (
    <>
      {/* TOAST NOTIFICATION */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          style={{
            position: "fixed",
            bottom: "28px",
            right: "28px",
            zIndex: 9999,
            background: "#123d32",
            color: "#fff",
            padding: "14px 22px",
            borderRadius: "999px",
            boxShadow: "0 12px 36px rgba(0,0,0,0.25)",
            display: "flex",
            alignItems: "center",
            gap: "10px",
            fontSize: "14px",
            fontWeight: 600,
          }}
        >
          <Check size={18} color="#fff" />
          {toast}
        </div>
      )}

      {/* SHOPPING BAG DRAWER */}
      <Sheet open={cartOpen} onOpenChange={setCartOpen}>
        <SheetContent className="cart-sheet" showCloseButton={true}>
          <div className="cart-header">
            <p className="eyebrow">YOUR SHOPPING BAG</p>
            <SheetTitle>
              Your Bag <span>({cartCount} {cartCount === 1 ? "item" : "items"})</span>
            </SheetTitle>
            <SheetDescription>Review your leather items and proceed to express checkout.</SheetDescription>

            {/* Specialized Cart Status Box */}
            {isAuthenticated && user ? (
              <div
                style={{
                  marginTop: "12px",
                  padding: "8px 12px",
                  backgroundColor: "#f4f7f5",
                  border: "1px solid #d1ded7",
                  borderRadius: "2px",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  fontSize: "12px",
                }}
              >
                <div style={{ display: "flex", alignItems: "center", gap: "6px", color: "#123d32", fontWeight: 600 }}>
                  <span style={{ fontSize: "14px" }}>✦</span>
                  <span>{user.name.split(" ")[0]}’s Specialized Bag</span>
                </div>
                <span style={{ fontSize: "11px", color: isCartSyncing ? "#888" : "#166534", fontWeight: 500 }}>
                  {isCartSyncing ? "Syncing..." : "✓ Cloud Synced"}
                </span>
              </div>
            ) : (
              <div
                onClick={() => {
                  setCartOpen(false);
                  setAccountModalTab("register");
                  setAccountModalOpen(true);
                }}
                style={{
                  marginTop: "12px",
                  padding: "8px 12px",
                  backgroundColor: "#faf8f5",
                  border: "1px dashed #d8cebe",
                  borderRadius: "2px",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  fontSize: "12px",
                  color: "#123d32",
                  cursor: "pointer",
                }}
                title="Create an account to have your own specialized bag"
              >
                <span>Save this bag to your personal account</span>
                <span style={{ fontWeight: 700, textDecoration: "underline" }}>Sign Up →</span>
              </div>
            )}
          </div>

          {cart.length === 0 ? (
            <div className="cart-empty">
              <ShoppingBag size={42} strokeWidth={1} color="#123d32" />
              <h3>Your bag is currently empty</h3>
              <p>Discover our handcrafted European leather bags, shoes, and jackets.</p>
              <div style={{ display: "flex", flexDirection: "column", gap: 10, width: "100%", maxWidth: "260px" }}>
                <Link
                  href="/bags"
                  onClick={() => setCartOpen(false)}
                  className="dark-button"
                  style={{ textDecoration: "none", textAlign: "center" }}
                >
                  Shop Bags <ArrowRight size={16} />
                </Link>
                <Link
                  href="/"
                  onClick={() => setCartOpen(false)}
                  style={{
                    display: "block",
                    textAlign: "center",
                    padding: "12px",
                    border: "1px solid #123d32",
                    color: "#123d32",
                    fontSize: "12px",
                    fontWeight: 700,
                    textDecoration: "none",
                  }}
                >
                  Browse All Products
                </Link>
              </div>
            </div>
          ) : (
            <>
              <div className="cart-items">
                {cart.map((item) => {
                  const product = catalog.find((p) => p.id === item.id);
                  const displayProduct = product ?? {
                    ...item,
                    position: "center center",
                    sizes: [item.size],
                  };
                  const maxQty = product?.stockQuantity ?? 10;
                  const unavailable = catalogLoaded && (!product || !product.inStock || maxQty < item.quantity);
                  return (
                    <div className="cart-item" key={item.itemKey || item.id + item.size}>
                      <div className="cart-item-image">
                        <Image src={displayProduct.image} alt={displayProduct.name} fill sizes="100px" unoptimized={shouldBypassImageOptimization(displayProduct.image)} style={{ objectPosition: displayProduct.position }} />
                      </div>
                      <div className="cart-item-info">
                        <p>{displayProduct.category}</p>
                        <Link
                          href={`/products/${displayProduct.id}`}
                          onClick={() => setCartOpen(false)}
                          style={{ textDecoration: "none", color: "inherit" }}
                        >
                          <h3 style={{ margin: "2px 0 4px" }}>{displayProduct.name}</h3>
                        </Link>
                        <span style={{ fontSize: "11px", color: "#444", display: "block", lineHeight: "1.4" }}>
                          Size: {item.size} · <strong>{item.color || displayProduct.color}</strong>
                        </span>
                        <span style={{ fontSize: "10.5px", color: "#666", display: "block" }}>
                          {item.leather || "Full-Grain"} · {item.shape || "The Classic"}
                          {item.monogram ? ` · [Gold Monogram: ${item.monogram}]` : ""}
                        </span>
                        {item.designReference && <span className="cart-reference-note">Private design reference attached</span>}
                        {unavailable && <span className="cart-unavailable-note">This item is no longer available in the selected quantity. Update or remove it to continue.</span>}

                        <div style={{ display: "flex", alignItems: "center", gap: "12px", marginTop: "10px" }}>
                          <div className="quantity">
                            <button
                              type="button"
                              onClick={() => changeQuantity(item.itemKey || item.id, item.size, -1)}
                              aria-label={`Decrease quantity of ${item.name}`}
                            >
                              <Minus size={13} />
                            </button>
                            <span>{item.quantity}</span>
                            <button
                              type="button"
                              onClick={() => changeQuantity(item.itemKey || item.id, item.size, 1)}
                              disabled={item.quantity >= maxQty || unavailable}
                              aria-label={`Increase quantity of ${item.name}`}
                              style={{ opacity: item.quantity >= maxQty ? 0.4 : 1 }}
                            >
                              <Plus size={13} />
                            </button>
                          </div>

                          <button
                            type="button"
                            onClick={() => removeFromCart(item.itemKey || item.id, item.size)}
                            style={{
                              background: "none",
                              border: 0,
                              color: "#888",
                              cursor: "pointer",
                              padding: "4px",
                            }}
                            title="Remove from bag"
                            aria-label={`Remove ${item.name} from bag`}
                          >
                            <Trash2 size={15} />
                          </button>
                        </div>
                      </div>
                      <strong>{formatPrice(displayProduct.price * item.quantity)}</strong>
                    </div>
                  );
                })}
              </div>

              <div className="cart-summary">
                <div className="cart-summary-line">
                  <span>Subtotal</span>
                  <strong>{formatPrice(subtotal)}</strong>
                </div>

                <div className="cart-shipping-notice">
                  <Check size={14} color="#123d32" /> Free Worldwide Express Shipping Included
                </div>

                {isCartSyncing && <p className="cart-sync-note" role="status">Saving your bag…</p>}
                {catalogLoaded && cart.some((item) => {
                  const product = catalog.find((entry) => entry.id === item.id);
                  return !product || !product.inStock || (product.stockQuantity ?? 0) < item.quantity;
                }) && <p className="cart-unavailable-note" role="alert">Please update unavailable items before checkout.</p>}

                <button
                  type="button"
                  className="dark-button checkout-button"
                  onClick={() => {
                    setCartOpen(false);
                    setCheckoutModalOpen(true);
                  }}
                  disabled={isCartSyncing || (catalogLoaded && cart.some((item) => {
                    const product = catalog.find((entry) => entry.id === item.id);
                    return !product || !product.inStock || (product.stockQuantity ?? 0) < item.quantity;
                  }))}
                  style={{ cursor: "pointer", width: "100%", justifyContent: "center" }}
                >
                  {isCartSyncing ? "Saving your bag…" : "Proceed to Checkout"} <ArrowRight size={17} />
                </button>

                <button type="button" className="continue-shopping" onClick={() => setCartOpen(false)}>
                  Continue shopping
                </button>

                <div style={{ textAlign: "center", marginTop: "10px" }}>
                  <Link
                    href="/cart"
                    onClick={() => setCartOpen(false)}
                    style={{ fontSize: "12px", color: "#666", textDecoration: "underline" }}
                  >
                    View Full Bag Page
                  </Link>
                </div>
              </div>
            </>
          )}
        </SheetContent>
      </Sheet>

      {/* QUICK VIEW PRODUCT MODAL */}
      <Dialog
        open={selectedProduct !== null}
        onOpenChange={(open) => {
          if (!open) {
            setSelectedProduct(null);
            resetQuickViewOptions();
          }
        }}
      >
        <DialogContent className="product-dialog" showCloseButton={true}>
          {selectedProduct && (
            <>
              <div className="dialog-image">
                <Image
                  src={selectedProduct.image}
                  unoptimized={shouldBypassImageOptimization(selectedProduct.image)}
                  alt={selectedProduct.name}
                  fill
                  sizes="(max-width: 760px) 100vw, 50vw"
                  style={{ objectPosition: selectedProduct.position }}
                />
              </div>

              <div className="dialog-info">
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                  <p className="eyebrow">
                    {selectedProduct.category === "Footwear" ? "Shoes & Boots" : selectedProduct.category} · {selectedProduct.color}
                  </p>
                  <div style={{ display: "flex", alignItems: "center", gap: 4, fontSize: "12px", color: "#5b1f2b", fontWeight: 700 }}>
                    <Star size={13} fill="#5b1f2b" /> {selectedProduct.rating ?? 4.9} ({selectedProduct.reviews ?? 32} reviews)
                  </div>
                </div>

                <DialogTitle>{selectedProduct.name}</DialogTitle>
                <p className="dialog-price">{formatPrice(selectedProduct.price)}</p>
                <DialogDescription>{selectedProduct.description}</DialogDescription>

                {/* Stock indicator */}
                <div style={{ margin: "2px 0 16px", fontSize: "13px", fontWeight: 600 }}>
                  {selectedProduct.inStock !== false && (selectedProduct.stockQuantity ?? 10) > 0 ? (
                    <span style={{ color: "#166534", display: "flex", alignItems: "center", gap: 6 }}>
                      <Check size={16} /> {(selectedProduct.stockQuantity ?? 10) <= 3 ? `Only ${selectedProduct.stockQuantity} left` : "In stock · Ready to ship"}
                    </span>
                  ) : (
                    <span style={{ color: "#9b3a32" }}>Currently out of stock</span>
                  )}
                </div>

                {/* Bespoke Atelier Customizer: Colour, Choice of Leather, Shape of Design */}
                <ItemCustomizerSelector
                  selectedColor={modalColor}
                  onSelectColor={setModalColor}
                  selectedLeather={modalLeather}
                  onSelectLeather={setModalLeather}
                  selectedShape={modalShape}
                  onSelectShape={setModalShape}
                  monogram={modalMonogram}
                  onMonogramChange={setModalMonogram}
                  compact={true}
                />

                {/* Size options */}
                <div className="size-heading" style={{ marginTop: "14px" }}>
                  <span>{selectedProduct.sizes.length === 1 ? "SIZE: ONE SIZE" : "SELECT SIZE"}</span>
                  {selectedProduct.category !== "Bags" && (
                    <button
                      type="button"
                      className="size-guide-btn"
                      onClick={() => setSizeGuideOpen(true)}
                    >
                      Size Guide
                    </button>
                  )}
                </div>

                <div className="size-grid">
                  {selectedProduct.sizes.map((s) => {
                    const active = (modalSize || selectedProduct.sizes[0]) === s;
                    return (
                      <button
                        key={s}
                        type="button"
                        className={active ? "selected" : ""}
                        onClick={() => setModalSize(s)}
                      >
                        {s}
                      </button>
                    );
                  })}
                </div>

                {/* Quantity and Add to Bag */}
                <div style={{ display: "flex", gap: "10px", marginTop: "18px", alignItems: "center" }}>
                  <div className="quantity" style={{ margin: 0 }}>
                    <button
                      type="button"
                      onClick={() => setModalQuantity((q) => Math.max(1, q - 1))}
                      aria-label="Decrease quantity"
                    >
                      <Minus size={13} />
                    </button>
                    <span>{modalQuantity}</span>
                    <button
                      type="button"
                      onClick={() => setModalQuantity((q) => Math.min((selectedProduct.stockQuantity ?? 10), q + 1))}
                      disabled={modalQuantity >= (selectedProduct.stockQuantity ?? 10) || selectedProduct.inStock === false}
                      aria-label="Increase quantity"
                    >
                      <Plus size={13} />
                    </button>
                  </div>

                  <button
                    type="button"
                    className="dark-button add-to-bag"
                    style={{ flex: 1, justifyContent: "center" }}
                    disabled={selectedProduct.inStock === false || (selectedProduct.stockQuantity ?? 10) < 1}
                    onClick={() => {
                      addToCart(selectedProduct, modalSize || selectedProduct.sizes[0], modalQuantity, {
                        color: modalColor,
                        leather: modalLeather,
                        shape: modalShape,
                        monogram: modalMonogram.trim(),
                      });
                      setSelectedProduct(null);
                      resetQuickViewOptions();
                    }}
                  >
                    {selectedProduct.inStock === false || (selectedProduct.stockQuantity ?? 10) < 1
                      ? "Out of stock"
                      : `Add to Cart — ${formatPrice(selectedProduct.price * modalQuantity)}`}
                    <ShoppingBag size={17} style={{ marginLeft: "8px" }} />
                  </button>
                </div>

                <div style={{ marginTop: "14px", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                  <Link
                    href={`/products/${selectedProduct.id}`}
                    onClick={() => {
                      setSelectedProduct(null);
                      resetQuickViewOptions();
                    }}
                    style={{
                      fontSize: "13px",
                      fontWeight: 600,
                      color: "#123d32",
                      display: "inline-flex",
                      alignItems: "center",
                      gap: "4px",
                    }}
                  >
                    Open full product page <ArrowRight size={14} />
                  </Link>
                  <span style={{ fontSize: "12px", color: "#666" }}>Free express delivery</span>
                </div>
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>

      {/* CHECKOUT MODAL */}
      <Dialog open={checkoutModalOpen} onOpenChange={setCheckoutModalOpen}>
        <DialogContent className="checkout-dialog" showCloseButton={true}>
          <DialogTitle style={{ fontFamily: "var(--dioka-font)", fontSize: "30px", color: "#123d32", margin: "0 0 4px" }}>
            Express Checkout
          </DialogTitle>
          <DialogDescription style={{ color: "#666", marginBottom: "20px" }}>
            Complete your order. All items include complimentary express shipping and insurance.
          </DialogDescription>

          <form onSubmit={handleCompleteOrder}>
            <div style={{ display: "grid", gap: "12px", marginBottom: "20px" }}>
              <div>
                <label style={{ display: "block", fontSize: "11px", fontWeight: 700, textTransform: "uppercase", marginBottom: "4px" }}>
                  Full Name
                </label>
                <input
                  type="text"
                  required
                  autoComplete="name"
                  value={activeName}
                  onChange={(e) => updateCheckoutField("name", e.target.value)}
                  style={{ width: "100%", padding: "10px", border: "1px solid #d8e0d9", fontSize: "14px" }}
                />
              </div>

              <div>
                <label style={{ display: "block", fontSize: "11px", fontWeight: 700, textTransform: "uppercase", marginBottom: "4px" }}>
                  Email Address
                </label>
                <input
                  type="email"
                  required
                  autoComplete="email"
                  value={activeEmail}
                  onChange={(e) => updateCheckoutField("email", e.target.value)}
                  style={{ width: "100%", padding: "10px", border: "1px solid #d8e0d9", fontSize: "14px" }}
                />
              </div>

              <div>
                <label style={{ display: "block", fontSize: "11px", fontWeight: 700, textTransform: "uppercase", marginBottom: "4px" }}>
                  Delivery Address
                </label>
                <input
                  type="text"
                  required
                  autoComplete="street-address"
                  value={activeAddress}
                  onChange={(e) => updateCheckoutField("address", e.target.value)}
                  style={{ width: "100%", padding: "10px", border: "1px solid #d8e0d9", fontSize: "14px" }}
                />
              </div>

              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "10px" }}>
                <div>
                  <label style={{ display: "block", fontSize: "11px", fontWeight: 700, textTransform: "uppercase", marginBottom: "4px" }}>
                    City
                  </label>
                  <input
                    type="text"
                    required
                    autoComplete="address-level2"
                    value={activeCity}
                    onChange={(e) => updateCheckoutField("city", e.target.value)}
                    style={{ width: "100%", padding: "10px", border: "1px solid #d8e0d9", fontSize: "14px" }}
                  />
                </div>
                <div>
                  <label style={{ display: "block", fontSize: "11px", fontWeight: 700, textTransform: "uppercase", marginBottom: "4px" }}>
                    Postal Code
                  </label>
                  <input
                    type="text"
                    required
                    autoComplete="postal-code"
                    value={activeZip}
                    onChange={(e) => updateCheckoutField("zip", e.target.value)}
                    style={{ width: "100%", padding: "10px", border: "1px solid #d8e0d9", fontSize: "14px" }}
                  />
                </div>
              </div>
              <div>
                <label style={{ display: "block", fontSize: "11px", fontWeight: 700, textTransform: "uppercase", marginBottom: "4px" }}>Country</label>
              <input type="text" required autoComplete="country-name" value={activeCountry} onChange={(e) => updateCheckoutField("country", e.target.value)} style={{ width: "100%", padding: "10px", border: "1px solid #d8e0d9", fontSize: "14px" }} />
              </div>
            </div>

            {/* Payment Summary Box */}
            <div style={{ background: "#f8f7f3", padding: "16px", border: "1px solid #d8e0d9", marginBottom: "20px" }}>
              <div style={{ display: "flex", justifyContent: "space-between", marginBottom: "6px" }}>
                <span>Items Subtotal ({cartCount})</span>
                <strong>{new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(subtotal)}</strong>
              </div>
              <div style={{ display: "flex", justifyContent: "space-between", marginBottom: "6px", color: "#166534" }}>
                <span>Worldwide Express Delivery</span>
                <span>FREE</span>
              </div>
              <div style={{ display: "flex", justifyContent: "space-between", fontSize: "18px", fontWeight: 700, borderTop: "1px solid #d8e0d9", paddingTop: "8px", marginTop: "8px" }}>
                <span>Total to Pay</span>
                <span style={{ color: "#123d32" }}>{new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(subtotal)}</span>
              </div>
              <small style={{ display: "block", marginTop: 10, color: "#66775f" }}>Payment is processed in USD. Prices shown in another display currency are estimates.</small>
            </div>

            <button
              type="submit"
              disabled={checkoutBusy || checkoutWait > 0 || cart.length === 0}
              className="dark-button"
              style={{ width: "100%", justifyContent: "center", padding: "16px" }}
            >
              {checkoutWait ? `Please retry in ${checkoutWait}s` : checkoutBusy ? "Preparing secure checkout…" : `Place Order · ${new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(subtotal)}`}
              <Lock size={16} style={{ marginLeft: "8px" }} />
            </button>
          </form>
        </DialogContent>
      </Dialog>

      {/* TRACK ORDER MODAL */}
      <Dialog open={orderTrackingOpen} onOpenChange={setOrderTrackingOpen}>
        <DialogContent style={{ maxWidth: "520px", padding: "32px", background: "#fff" }} showCloseButton={true}>
          <DialogTitle style={{ fontFamily: "var(--dioka-font)", fontSize: "28px", color: "#123d32", margin: "0 0 8px" }}>
            Track Your Order
          </DialogTitle>
          <DialogDescription style={{ color: "#666", marginBottom: "20px" }}>
            Enter your order reference number (e.g. DIOKA-824194) to view real-time delivery and courier status.
          </DialogDescription>

          <form onSubmit={handleTrackOrder} style={{ display: "flex", gap: "10px", marginBottom: "16px" }}>
            <input
              type="text"
              placeholder="e.g. DIOKA-78291"
              required
              value={trackingCode}
              onChange={(e) => setTrackingCode(e.target.value)}
              style={{ flex: 1, padding: "12px", border: "1px solid #d8e0d9", fontSize: "14px" }}
            />
            <button type="submit" className="dark-button" style={{ minHeight: "auto", padding: "12px 20px" }}>
              Track
            </button>
          </form>

          {trackingResult && (
            <div style={{ background: "#f8f7f3", border: "1px solid #d8e0d9", padding: "16px", fontSize: "14px", color: "#123d32", lineHeight: "1.5" }}>
              <div style={{ display: "flex", alignItems: "center", gap: 8, fontWeight: 700, color: "#5b1f2b", marginBottom: 6 }}>
                <Package size={16} /> Status: In Transit
              </div>
              {trackingResult}
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* SIZE GUIDE MODAL */}
      <Dialog open={sizeGuideOpen} onOpenChange={setSizeGuideOpen}>
        <DialogContent style={{ maxWidth: "600px", padding: "32px", background: "#fff" }} showCloseButton={true}>
          <DialogTitle style={{ fontFamily: "var(--dioka-font)", fontSize: "28px", color: "#123d32", margin: "0 0 12px" }}>
            Size & Fit Guide
          </DialogTitle>
          <DialogDescription style={{ color: "#666", marginBottom: "20px" }}>
            Our garments and footwear fit true to standard European sizing. If you are between sizes, we recommend sizing up.
          </DialogDescription>

          <h4 style={{ margin: "16px 0 8px", fontSize: "13px", fontWeight: 700, color: "#5b1f2b", textTransform: "uppercase", letterSpacing: ".08em" }}>
            Footwear Size Conversion
          </h4>
          <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "13px", marginBottom: "24px" }}>
            <thead>
              <tr style={{ background: "#f8f7f3", borderBottom: "1px solid #d8e0d9", textAlign: "left" }}>
                <th style={{ padding: "8px" }}>EU Size</th>
                <th style={{ padding: "8px" }}>US Men</th>
                <th style={{ padding: "8px" }}>US Women</th>
                <th style={{ padding: "8px" }}>Foot Length</th>
              </tr>
            </thead>
            <tbody>
              <tr style={{ borderBottom: "1px solid #eee" }}><td style={{ padding: "8px" }}>EU 38</td><td>5.5</td><td>7.5</td><td>24.5 cm</td></tr>
              <tr style={{ borderBottom: "1px solid #eee" }}><td style={{ padding: "8px" }}>EU 39</td><td>6.5</td><td>8.5</td><td>25.1 cm</td></tr>
              <tr style={{ borderBottom: "1px solid #eee" }}><td style={{ padding: "8px" }}>EU 40</td><td>7.5</td><td>9.5</td><td>25.8 cm</td></tr>
              <tr style={{ borderBottom: "1px solid #eee" }}><td style={{ padding: "8px" }}>EU 41</td><td>8.5</td><td>10.5</td><td>26.5 cm</td></tr>
              <tr style={{ borderBottom: "1px solid #eee" }}><td style={{ padding: "8px" }}>EU 42</td><td>9.0</td><td>11.0</td><td>27.1 cm</td></tr>
              <tr style={{ borderBottom: "1px solid #eee" }}><td style={{ padding: "8px" }}>EU 43</td><td>10.0</td><td>12.0</td><td>27.8 cm</td></tr>
              <tr style={{ borderBottom: "1px solid #eee" }}><td style={{ padding: "8px" }}>EU 44</td><td>11.0</td><td>13.0</td><td>28.5 cm</td></tr>
              <tr><td style={{ padding: "8px" }}>EU 45</td><td>12.0</td><td>14.0</td><td>29.2 cm</td></tr>
            </tbody>
          </table>
        </DialogContent>
      </Dialog>

      {/* USER ACCOUNT MODAL (SIGN IN / SIGN UP / SPECIALIZED BAG) */}
      <AccountModal />

      {/* SUPABASE BACKEND INTEGRATION MODAL */}

      {/* REAL-TIME CURRENCY CONVERTER MODAL */}
      <CurrencyConverterModal
        open={currencyConverterModalOpen}
        onOpenChange={setCurrencyConverterModalOpen}
      />
    </>
  );
}
