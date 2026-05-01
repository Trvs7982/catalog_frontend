import { useEffect, useMemo, useState } from 'react'
import './App.css'

const API_BASE = '/api'

function App() {
  const [products, setProducts] = useState([])
  const [sales, setSales] = useState([])
  const [summary, setSummary] = useState({ total_revenue: 0, total_orders: 0, total_items_sold: 0 })
  const [cart, setCart] = useState({})
  const [activeTab, setActiveTab] = useState('store')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')

  useEffect(() => {
    loadData()
  }, [])

  const loadData = async () => {
    setLoading(true)
    setError('')
    try {
      const [productsRes, salesRes] = await Promise.all([
        fetch(`${API_BASE}/products`),
        fetch(`${API_BASE}/sales`),
      ])

      if (!productsRes.ok || !salesRes.ok) {
        throw new Error('Error cargando datos de la tienda.')
      }

      const productsData = await productsRes.json()
      const salesData = await salesRes.json()
      setProducts(productsData)
      setSales(salesData.sales || [])
      setSummary(salesData.summary || { total_revenue: 0, total_orders: 0, total_items_sold: 0 })
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error desconocido')
    } finally {
      setLoading(false)
    }
  }

  const cartItems = useMemo(
    () => Object.values(cart).filter((item) => item.quantity > 0),
    [cart],
  )

  const cartTotal = useMemo(
    () => cartItems.reduce((sum, item) => sum + item.price * item.quantity, 0),
    [cartItems],
  )

  const cartCount = useMemo(
    () => cartItems.reduce((sum, item) => sum + item.quantity, 0),
    [cartItems],
  )

  const handleAddToCart = (product) => {
    setCart((current) => {
      const existing = current[product.id] || { ...product, quantity: 0 }
      const nextQuantity = Math.min(existing.quantity + 1, product.stock)
      return {
        ...current,
        [product.id]: { ...existing, quantity: nextQuantity },
      }
    })
  }

  const handleQuantity = (productId, delta) => {
    setCart((current) => {
      const item = current[productId]
      if (!item) return current
      const next = item.quantity + delta
      if (next <= 0) {
        const nextCart = { ...current }
        delete nextCart[productId]
        return nextCart
      }
      return {
        ...current,
        [productId]: { ...item, quantity: next },
      }
    })
  }

  const handleCheckout = async () => {
    if (!cartItems.length) {
      setMessage('El carrito está vacío.')
      return
    }

    setLoading(true)
    setError('')
    setMessage('')

    try {
      const response = await fetch(`${API_BASE}/checkout`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          customer: 'Cliente demo',
          items: cartItems.map((item) => ({ product_id: item.id, quantity: item.quantity })),
        }),
      })

      const result = await response.json()
      if (!response.ok) {
        throw new Error(result.detail || 'No se pudo procesar la compra.')
      }

      setMessage('Compra realizada con éxito. Gracias por su compra.')
      setCart({})
      await loadData()
      setActiveTab('ventas')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error desconocido')
    } finally {
      setLoading(false)
    }
  }

  const renderProductCard = (product) => {
    const isOutOfStock = product.stock <= 0
    const quantityInCart = cart[product.id]?.quantity || 0

    return (
      <article key={product.id} className="product-card">
        <div className="product-image">
          {product.image_url ? <img src={product.image_url} alt={product.name} /> : <div className="image-fallback">Sin imagen</div>}
        </div>
        <div className="product-body">
          <div className="product-meta">
            <span className="product-category">{product.category}</span>
            <strong className="product-price">${product.price.toFixed(2)}</strong>
          </div>
          <h3>{product.name}</h3>
          <p>{product.description}</p>
          <div className="product-stock">
            {isOutOfStock ? 'Agotado' : `Stock disponible: ${product.stock}`}
          </div>
          <button
            type="button"
            className="button-primary"
            onClick={() => handleAddToCart(product)}
            disabled={isOutOfStock || quantityInCart >= product.stock}
          >
            {isOutOfStock ? 'No disponible' : 'Agregar al carro'}
          </button>
          {quantityInCart > 0 && <div className="quantity-note">En el carrito: {quantityInCart}</div>}
        </div>
      </article>
    )
  }

  return (
    <div className="store-layout">
      <header className="store-header">
        <div>
          <p className="eyebrow">Demo ecommerce</p>
          <h1>Tienda de ropa sencilla</h1>
          <p className="subtitle">Explora productos mock, administra stock y revisa las ventas registradas en memoria.</p>
        </div>
        <div className="header-summary">
          <div>
            <span>Ventas</span>
            <strong>{summary.total_orders}</strong>
          </div>
          <div>
            <span>Ingresos</span>
            <strong>${summary.total_revenue.toFixed(2)}</strong>
          </div>
          <div>
            <span>Artículos vendidos</span>
            <strong>{summary.total_items_sold}</strong>
          </div>
        </div>
      </header>

      <nav className="tabs">
        <button className={activeTab === 'store' ? 'active' : ''} onClick={() => setActiveTab('store')}>
          Tienda
        </button>
        <button className={activeTab === 'ventas' ? 'active' : ''} onClick={() => setActiveTab('ventas')}>
          Panel de ventas
        </button>
      </nav>

      <main className="content-grid">
        <section className="main-panel">
          {loading && <div className="notice">Cargando datos...</div>}
          {error && <div className="notice notice-error">{error}</div>}
          {message && <div className="notice notice-success">{message}</div>}

          {activeTab === 'store' ? (
            <div className="products-grid">
              {products.length > 0 ? products.map(renderProductCard) : <p>No hay productos disponibles.</p>}
            </div>
          ) : (
            <section className="sales-panel">
              {sales.length > 0 ? (
                sales.map((sale) => (
                  <article key={sale.sale_id} className="sale-card">
                    <div className="sale-header">
                      <div>
                        <strong>Orden #{sale.sale_id}</strong>
                        <p>{new Date(sale.created_at).toLocaleString()}</p>
                      </div>
                      <span className="sale-total">${sale.total.toFixed(2)}</span>
                    </div>
                    <p className="sale-customer">Cliente: {sale.customer}</p>
                    <ul>
                      {sale.items.map((item) => (
                        <li key={item.product_id}>
                          {item.quantity} × {item.name} (${item.unit_price.toFixed(2)})
                        </li>
                      ))}
                    </ul>
                  </article>
                ))
              ) : (
                <p>No se registraron ventas aún.</p>
              )}
            </section>
          )}
        </section>

        <aside className="cart-panel">
          <div className="cart-box">
            <h2>Carrito</h2>
            <p>{cartCount} artículo{cartCount === 1 ? '' : 's'} seleccionado{cartCount === 1 ? '' : 's'}</p>
            {cartItems.length > 0 ? (
              <div className="cart-items">
                {cartItems.map((item) => (
                  <div key={item.id} className="cart-item">
                    <div>
                      <strong>{item.name}</strong>
                      <p>{item.quantity} × ${item.price.toFixed(2)}</p>
                    </div>
                    <div className="cart-actions">
                      <button type="button" onClick={() => handleQuantity(item.id, -1)}>-</button>
                      <span>{item.quantity}</span>
                      <button type="button" onClick={() => handleQuantity(item.id, 1)} disabled={item.quantity >= item.stock}>+</button>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p>Agrega productos para comenzar la compra.</p>
            )}
            <div className="cart-total">
              <span>Total</span>
              <strong>${cartTotal.toFixed(2)}</strong>
            </div>
            <button type="button" className="button-primary button-full" onClick={handleCheckout} disabled={cartItems.length === 0 || loading}>
              Finalizar compra
            </button>
            <button type="button" className="button-secondary button-full" onClick={() => setCart({})} disabled={!cartItems.length || loading}>
              Vaciar carrito
            </button>
          </div>
          <div className="panel-note">
            El backend está en memoria. Reinicia el servidor para volver a recuperar stock inicial si necesitas empezar de cero.
          </div>
        </aside>
      </main>
    </div>
  )
}

export default App
