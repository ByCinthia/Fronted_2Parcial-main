import React, { useMemo, useState, useEffect } from "react";
import { useCart } from "../../context/CartContext";
import { Link } from "react-router-dom";
import { listProducts, listCategories } from "./service_shop";
import type { Product, ProductVariant, Category } from "./service_shop";
import CartIcon from "./CartIcon";
import "./shop.css";
import "../../Styles/layout_base.css";

export default function Shop() {
  const { addVariant } = useCart();
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [categoriesLoading, setCategoriesLoading] = useState(true);
  const [activeCategory, setActiveCategory] = useState<string>("all");
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [selectedVariant, setSelectedVariant] = useState<ProductVariant | null>(null);
  const [quantity, setQuantity] = useState(1);

  // Cargar productos y categorías al montar
  useEffect(() => {
    Promise.all([loadProducts(), loadCategories()]).then(() => {
      setLoading(false);
    });
  }, []);

  const loadProducts = async () => {
    try {
      const data = await listProducts({ active: true });
      setProducts(Array.isArray(data) ? data : []);
    } catch (error) {
      console.error("Error loading products:", error);
    }
  };

  const loadCategories = async () => {
    try {
      setCategoriesLoading(true);
      const data = await listCategories();
      const activeCategories = Array.isArray(data) 
        ? data.filter((cat: Category) => cat.activo !== false)
        : [];
      setCategories(activeCategories);
    } catch (error) {
      console.error("Error loading categories:", error);
    } finally {
      setCategoriesLoading(false);
    }
  };

  const filteredProducts = useMemo(() => {
    if (activeCategory === "all") return products;
    return products.filter(product => String(product.categoria.id) === activeCategory);
  }, [products, activeCategory]);

  const openProductDetail = (product: Product) => {
    setSelectedProduct(product);
    const firstAvailable = product.available_variants?.[0];
    setSelectedVariant(firstAvailable || null);
    setQuantity(1);
  };

  const closeProductDetail = () => {
    setSelectedProduct(null);
    setSelectedVariant(null);
  };

  const handleVariantChange = (variant: ProductVariant) => {
    setSelectedVariant(variant);
    setQuantity(1);
  };

  const addToCartFromGrid = (e: React.MouseEvent, product: Product) => {
    e.stopPropagation();
    const firstVariant = product.available_variants?.[0];
    if (!firstVariant) {
      alert("Este producto no está disponible");
      return;
    }

    addVariant({
      variant_id: firstVariant.id,
      product_id: product.id,
      product_name: product.name,
      size: firstVariant.size,
      color: firstVariant.color,
      quantity: 1,
      price: parseFloat(firstVariant.sale_price),
      stock_available: firstVariant.stock,
      is_available: firstVariant.is_available,
      image_url: product.images[0]?.image_url
    });
  };

  const addToCartFromDetail = () => {
    if (!selectedProduct || !selectedVariant) return;

    addVariant({
      variant_id: selectedVariant.id,
      product_id: selectedProduct.id,
      product_name: selectedProduct.name,
      size: selectedVariant.size,
      color: selectedVariant.color,
      quantity: quantity,
      price: parseFloat(selectedVariant.sale_price),
      stock_available: selectedVariant.stock,
      is_available: selectedVariant.is_available,
      image_url: selectedProduct.images[0]?.image_url
    });

    closeProductDetail();
  };


  if (loading || categoriesLoading) {
    return (
      <main className="page-root">
        <div className="page-container">
          <div className="loading-state">
            <h2>Cargando tienda...</h2>
            <div className="loading-spinner"></div>
          </div>
        </div>
      </main>
    );
  }

  const categoryOptions = [
    { id: "all", label: "Todos", count: products.length },
    ...categories.map(cat => ({
      id: String(cat.id),
      label: cat.nombre,
      count: products.filter(p => p.categoria.id === cat.id).length
    }))
  ];

  return (
    <main className="page-root">
      <div className="page-container shop-header-row">
        <div className="shop-title-section">
          <h2>Catálogo — Éclat Studio</h2>
          <p>Descubre nuestra colección de ropa con estilo único.</p>
        </div>
        <div className="shop-header-actions">
          <Link to="/register" className="btn-primary register-btn">Crear cuenta</Link>
          <CartIcon />
        </div>
      </div>

      {/* Menú de categorías mejorado */}
      <nav className="shop-categories" aria-label="Categorías de productos">
        {categoryOptions.map((category) => (
          <button
            key={category.id}
            className={`cat-btn ${activeCategory === category.id ? "active" : ""}`}
            onClick={() => setActiveCategory(category.id)}
          >
            {category.label}
            <span className="cat-count">({category.count})</span>
          </button>
        ))}
      </nav>

      {/* Grid de productos mejorado */}
      <div className="products-grid">
        {filteredProducts.map((product) => {
          const mainImage = product.images.find(img => img.is_main) || product.images[0];
          const hasLowStock = product.variants.some(v => v.is_low_stock);
          
          return (
            <article key={product.id} className="product-card" onClick={() => openProductDetail(product)}>
              <div className="product-thumb">
                {mainImage ? (
                  <img 
                    src={mainImage.image_url} 
                    alt={mainImage.alt_text || product.name}
                    loading="lazy"
                  />
                ) : (
                  <div className="img-fallback">{product.name}</div>
                )}
                
                {/* Badges mejorados */}
                {!product.is_available && (
                  <div className="product-badge badge-danger">Agotado</div>
                )}
                {hasLowStock && product.is_available && (
                  <div className="product-badge badge-warning">Pocas unidades</div>
                )}
              </div>
              
              <div className="product-info">
                <h3 className="product-title">{product.name}</h3>
                <div className="price-row">
                  <strong className="product-price">${parseFloat(product.price).toFixed(2)}</strong>
                  {product.is_available && (
                    <button 
                      className="add-to-cart-btn"
                      onClick={(e) => addToCartFromGrid(e, product)} 
                      aria-label={`Añadir ${product.name} al carrito`}
                      disabled={!product.is_available}
                    >
                      Añadir
                    </button>
                  )}
                </div>
                
                {/* Info de variantes mejorada */}
                <div className="product-variants">
                  <small className="variants-info">
                    {product.available_variants && product.available_variants.length > 0
                      ? `${product.available_variants.length} opciones disponibles`
                      : "Sin stock"}
                  </small>
                </div>
              </div>
            </article>
          );
        })}
      </div>

      {/* Estado vacío mejorado */}
      {filteredProducts.length === 0 && !loading && (
        <div className="shop-empty">
          <div className="empty-icon">🛍️</div>
          {activeCategory === "all" ? (
            <>
              <h3>No hay productos disponibles</h3>
              <p>Vuelve pronto para ver nuestras novedades</p>
            </>
          ) : (
            <>
              <h3>Sin productos en esta categoría</h3>
              <p>Prueba explorando otras categorías</p>
            </>
          )}
        </div>
      )}

      {/* Modal de detalle mejorado */}
      {selectedProduct && (
        <div className="product-modal" role="dialog" aria-modal="true">
          <div className="product-modal-backdrop" onClick={closeProductDetail} />
          <aside className="product-modal-panel">
            <button className="modal-close" onClick={closeProductDetail} aria-label="Cerrar">✕</button>
            
            {/* Galería de imágenes */}
            <div className="product-images">
              {selectedProduct.images.map((img, index) => (
                <img 
                  key={img.id || index} 
                  src={img.image_url} 
                  alt={img.alt_text || selectedProduct.name}
                  className="detail-image"
                />
              ))}
            </div>

            <div className="product-detail">
              <h3 className="detail-title">{selectedProduct.name}</h3>
              <p className="detail-description muted">{selectedProduct.description}</p>

              {/* Selector de variante mejorado */}
              {selectedProduct.available_variants && selectedProduct.available_variants.length > 0 && (
                <div className="variant-selector">
                  <label className="variant-label">Selecciona una opción:</label>
                  <select 
                    className="variant-select"
                    value={selectedVariant?.id || ""} 
                    onChange={(e) => {
                      const variant = selectedProduct.available_variants?.find(v => v.id === parseInt(e.target.value));
                      if (variant) handleVariantChange(variant);
                    }}
                  >
                    <option value="">Seleccionar...</option>
                    {selectedProduct.available_variants.map(variant => (
                      <option key={variant.id} value={variant.id}>
                        {[variant.size, variant.color].filter(Boolean).join(" - ")} 
                        {variant.price && parseFloat(variant.price) !== parseFloat(selectedProduct.price) 
                          ? ` ($${parseFloat(variant.sale_price).toFixed(2)})` 
                          : ""}
                        {variant.is_low_stock ? " (Pocas unidades)" : ""}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {/* Precio y stock de la variante */}
              {selectedVariant && (
                <>
                  <div className="price-row detail-price">
                    <strong>${parseFloat(selectedVariant.sale_price).toFixed(2)}</strong>
                  </div>
                  <div className="stock-info">
                    <small className="stock-text">
                      Stock disponible: {selectedVariant.stock} unidades
                      {selectedVariant.is_low_stock && (
                        <span className="text-warning"> ⚠️ Pocas unidades</span>
                      )}
                    </small>
                  </div>

                  {/* Selector de cantidad mejorado */}
                  <div className="quantity-section">
                    <label className="qty-label">Cantidad</label>
                    <div className="qty-controls">
                      <button 
                        type="button"
                        className="qty-btn qty-minus"
                        onClick={() => setQuantity(q => Math.max(1, q - 1))}
                        disabled={quantity <= 1}
                      >
                        −
                      </button>
                      <input 
                        type="number"
                        className="qty-input"
                        value={quantity}
                        onChange={(e) => setQuantity(Math.max(1, parseInt(e.target.value) || 1))}
                        min="1"
                        max={selectedVariant.stock}
                      />
                      <button 
                        type="button"
                        className="qty-btn qty-plus"
                        onClick={() => setQuantity(q => Math.min(selectedVariant.stock, q + 1))}
                        disabled={quantity >= selectedVariant.stock}
                      >
                        +
                      </button>
                    </div>
                  </div>

                  {/* Botón añadir al carrito */}
                  <button 
                    className="btn-primary add-to-cart-detail"
                    onClick={addToCartFromDetail}
                    disabled={!selectedVariant.is_available || quantity > selectedVariant.stock}
                  >
                    Añadir al carrito ({quantity})
                  </button>
                </>
              )}
            </div>
          </aside>
        </div>
      )}
    </main>
  );
}
