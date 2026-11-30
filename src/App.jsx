import React, { useState, useEffect } from 'react';
import { db, auth } from './firebase';
import { collection, onSnapshot, addDoc, updateDoc, deleteDoc, doc, setDoc, getDoc } from 'firebase/firestore';
import { signInWithEmailAndPassword, onAuthStateChanged, signOut } from 'firebase/auth';
import { ShoppingCart, Plus, Minus, Trash2, Lock, LogOut, Package, Users, Image as ImageIcon, Send } from 'lucide-react';

const WHATSAPP_ESPOSA = "50670076898";

const CATEGORIAS = [
  "Todas",
  "Rendimiento Físico",
  "Cabello",
  "Multivitamínicos",
  "Cuidado de la Piel",
  "Maquillaje",
  "Fragancias",
  "Promociones"
];

const comprimirImagen = (file) => {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.readAsDataURL(file);
    reader.onload = (event) => {
      const img = new Image();
      img.src = event.target.result;
      img.onload = () => {
        const canvas = document.createElement('canvas');
        const MAX_WIDTH = 700;
        const scaleSize = MAX_WIDTH / img.width;
        canvas.width = img.width > MAX_WIDTH ? MAX_WIDTH : img.width;
        canvas.height = img.width > MAX_WIDTH ? img.height * scaleSize : img.height;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL('image/jpeg', 0.72));
      };
      img.onerror = reject;
    };
    reader.onerror = reject;
  });
};

export default function App() {
  const [user, setUser] = useState(null);
  const [esAdminRuta, setEsAdminRuta] = useState(window.location.pathname === '/admin');
  const [productos, setProductos] = useState([]);
  const [clientes, setClientes] = useState([]);
  const [bannerUrl, setBannerUrl] = useState("");
  const [categoriaActiva, setCategoriaActiva] = useState("Todas");
  const [carrito, setCarrito] = useState([]);
  const [verCarrito, setVerCarrito] = useState(false);
  const [nombreCliente, setNombreCliente] = useState("");
  const [direccionCliente, setDireccionCliente] = useState("");
  const [metodoPago, setMetodoPago] = useState("SINPE Móvil");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [tabAdmin, setTabAdmin] = useState("catalogo");
  const [nuevoProd, setNuevoProd] = useState({ nombre: "", precio: "", categoria: "Rendimiento Físico", stock: 1, imagen: null });
  const [nuevoCliente, setNuevoCliente] = useState({ nombre: "", telefono: "", saldo: "" });
  const [subiendo, setSubiendo] = useState(false);

  useEffect(() => {
    onAuthStateChanged(auth, (u) => setUser(u));
    const unsubProd = onSnapshot(collection(db, "productos"), (snap) => {
      setProductos(snap.docs.map(d => ({ id: d.id, ...d.data() })));
    });
    const unsubCli = onSnapshot(collection(db, "clientes"), (snap) => {
      setClientes(snap.docs.map(d => ({ id: d.id, ...d.data() })));
    });
    getDoc(doc(db, "config", "portada")).then((d) => {
      if (d.exists() && d.data().url) setBannerUrl(d.data().url);
    });
    return () => { unsubProd(); unsubCli(); };
  }, []);
  const agregarAlCarrito = (prod) => {
    const existe = carrito.find(item => item.id === prod.id);
    if (existe) {
      if (existe.cantidad < prod.stock) {
        setCarrito(carrito.map(item => item.id === prod.id ? { ...item, cantidad: item.cantidad + 1 } : item));
      }
    } else {
      setCarrito([...carrito, { ...prod, cantidad: 1 }]);
    }
  };

  const totalCarrito = carrito.reduce((acc, item) => acc + (Number(item.precio) * item.cantidad), 0);

  const enviarPedidoWhatsApp = () => {
    if (!nombreCliente.trim()) return alert("Por favor escribe tu nombre para el pedido.");
    let texto = `¡Hola Yessenia! Soy *${nombreCliente}*, me gustaría hacer este pedido de Farmasi:\n\n`;
    carrito.forEach(item => {
      texto += `• ${item.cantidad}x ${item.nombre} - ₡${(item.precio * item.cantidad).toLocaleString('es-CR')}\n`;
    });
    texto += `\n*Total a pagar: ₡${totalCarrito.toLocaleString('es-CR')}*`;
    texto += `\n*Método de pago:* ${metodoPago}`;
    if (direccionCliente.trim()) {
      texto += `\n*Entrega / Dirección:* ${direccionCliente}`;
    }
    const urlWa = "https://wa" + ".me/" + WHATSAPP_ESPOSA + "?text=" + encodeURIComponent(texto);
    window.open(urlWa, '_blank');
  };

  const handleLogin = async (e) => {
    e.preventDefault();
    try {
      await signInWithEmailAndPassword(auth, email, password);
    } catch (err) {
      alert("Correo o contraseña incorrectos");
    }
  };

  const subirBanner = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setSubiendo(true);
    try {
      const imagenComprimida = await comprimirImagen(file);
      await setDoc(doc(db, "config", "portada"), { url: imagenComprimida });
      setBannerUrl(imagenComprimida);
      alert("¡Foto de presentación actualizada!");
    } catch (err) {
      alert("Error al subir la foto. Intenta con otra imagen.");
    }
    setSubiendo(false);
  };

  const guardarProducto = async (e) => {
    e.preventDefault();
    if (!nuevoProd.nombre || !nuevoProd.precio || !nuevoProd.imagen) return alert("Completa todos los campos y elige una foto");
    setSubiendo(true);
    try {
      const imagenComprimida = await comprimirImagen(nuevoProd.imagen);
      await addDoc(collection(db, "productos"), {
        nombre: nuevoProd.nombre,
        precio: Number(nuevoProd.precio),
        categoria: nuevoProd.categoria,
        stock: Number(nuevoProd.stock),
        imagenUrl: imagenComprimida
      });
      setNuevoProd({ nombre: "", precio: "", categoria: "Rendimiento Físico", stock: 1, imagen: null });
      alert("¡Producto publicado en vivo!");
    } catch (err) {
      alert("Error al guardar el producto.");
    }
    setSubiendo(false);
  };

  const cambiarStock = async (id, stockActual, delta) => {
    const nuevo = Math.max(0, stockActual + delta);
    await updateDoc(doc(db, "productos", id), { stock: nuevo });
  };

  const guardarCliente = async (e) => {
    e.preventDefault();
    if (!nuevoCliente.nombre || !nuevoCliente.telefono) return;
    await addDoc(collection(db, "clientes"), {
      nombre: nuevoCliente.nombre,
      telefono: nuevoCliente.telefono,
      saldo: Number(nuevoCliente.saldo || 0)
    });
    setNuevoCliente({ nombre: "", telefono: "", saldo: "" });
  };

  const actualizarSaldo = async (id, saldoActual) => {
    const nuevoSaldo = prompt("Ingresa el nuevo saldo pendiente en colones (₡):", saldoActual);
    if (nuevoSaldo !== null && !isNaN(nuevoSaldo)) {
      await updateDoc(doc(db, "clientes", id), { saldo: Number(nuevoSaldo) });
    }
  };
  if (esAdminRuta) {
    if (!user) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-rose-50 p-4">
          <form onSubmit={handleLogin} className="bg-white p-8 rounded-2xl shadow-md w-full max-w-sm space-y-4">
            <div className="flex justify-center text-rose-600"><Lock size={40} /></div>
            <h2 className="text-xl font-bold text-center text-gray-800">Admin - Farmasi con Yessenia</h2>
            <input type="email" placeholder="Correo" className="w-full border p-2 rounded" value={email} onChange={e => setEmail(e.target.value)} required />
            <input type="password" placeholder="Contraseña" className="w-full border p-2 rounded" value={password} onChange={e => setPassword(e.target.value)} required />
            <button className="w-full bg-rose-600 text-white py-2 rounded font-semibold hover:bg-rose-700">Entrar</button>
            <button type="button" onClick={() => setEsAdminRuta(false)} className="w-full text-sm text-gray-500 underline">Volver a la tienda</button>
          </form>
        </div>
      );
    }

    return (
      <div className="min-h-screen bg-gray-50 pb-12">
        <header className="bg-rose-700 text-white p-4 flex justify-between items-center shadow">
          <h1 className="font-bold text-lg">Panel de Control - Yessenia</h1>
          <div className="flex gap-3">
            <button onClick={() => setEsAdminRuta(false)} className="text-sm bg-rose-800 px-3 py-1 rounded">Ver Tienda</button>
            <button onClick={() => signOut(auth)} className="flex items-center gap-1 text-sm bg-black/30 px-3 py-1 rounded"><LogOut size={16}/> Salir</button>
          </div>
        </header>

        <div className="max-w-4xl mx-auto mt-6 px-4">
          <div className="grid grid-cols-3 gap-2 bg-white p-1 rounded-xl shadow-sm mb-6">
            <button onClick={() => setTabAdmin("catalogo")} className={`py-2 px-3 rounded-lg font-medium flex items-center justify-center gap-2 text-sm ${tabAdmin === "catalogo" ? "bg-rose-600 text-white" : "text-gray-600"}`}>
              <ImageIcon size={18}/> 1. Catálogo
            </button>
            <button onClick={() => setTabAdmin("inventario")} className={`py-2 px-3 rounded-lg font-medium flex items-center justify-center gap-2 text-sm ${tabAdmin === "inventario" ? "bg-rose-600 text-white" : "text-gray-600"}`}>
              <Package size={18}/> 2. Inventario
            </button>
            <button onClick={() => setTabAdmin("clientes")} className={`py-2 px-3 rounded-lg font-medium flex items-center justify-center gap-2 text-sm ${tabAdmin === "clientes" ? "bg-rose-600 text-white" : "text-gray-600"}`}>
              <Users size={18}/> 3. Clientes
            </button>
          </div>

          {tabAdmin === "catalogo" && (
            <div className="space-y-6">
              <div className="bg-white p-5 rounded-xl shadow-sm">
                <h3 className="font-bold text-gray-800 mb-2">Cambiar Foto de Presentación (Portada)</h3>
                <input type="file" accept="image/*" onChange={subirBanner} className="text-sm" />
                {subiendo && <p className="text-xs text-rose-600 mt-1">Procesando y subiendo imagen...</p>}
              </div>

              <form onSubmit={guardarProducto} className="bg-white p-5 rounded-xl shadow-sm space-y-4">
                <h3 className="font-bold text-gray-800">Agregar Nuevo Producto</h3>
                <input type="text" placeholder="Nombre del producto (ej. Café Nutriplus)" className="w-full border p-2 rounded" value={nuevoProd.nombre} onChange={e => setNuevoProd({...nuevoProd, nombre: e.target.value})} />
                <div className="grid grid-cols-2 gap-3">
                  <input type="number" placeholder="Precio en Colones (₡)" className="border p-2 rounded" value={nuevoProd.precio} onChange={e => setNuevoProd({...nuevoProd, precio: e.target.value})} />
                  <input type="number" placeholder="Cantidad inicial" className="border p-2 rounded" value={nuevoProd.stock} onChange={e => setNuevoProd({...nuevoProd, stock: e.target.value})} />
                </div>
                <select className="w-full border p-2 rounded" value={nuevoProd.categoria} onChange={e => setNuevoProd({...nuevoProd, categoria: e.target.value})}>
                  {CATEGORIAS.filter(c => c !== "Todas").map(c => <option key={c} value={c}>{c}</option>)}
                </select>
                <div>
                  <label className="block text-sm text-gray-600 mb-1">Foto del producto:</label>
                  <input type="file" accept="image/*" onChange={e => setNuevoProd({...nuevoProd, imagen: e.target.files?.[0]})} className="text-sm" />
                </div>
                <button disabled={subiendo} className="w-full bg-rose-600 text-white py-2.5 rounded-lg font-bold hover:bg-rose-700">
                  {subiendo ? "Guardando en tiempo real..." : "Publicar Producto"}
                </button>
              </form>
            </div>
          )}
          {tabAdmin === "inventario" && (
            <div className="bg-white rounded-xl shadow-sm overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead className="bg-gray-100 text-gray-700 text-sm">
                  <tr>
                    <th className="p-3">Producto</th>
                    <th className="p-3">Precio</th>
                    <th className="p-3 text-center">Disponible</th>
                    <th className="p-3 text-right">Borrar</th>
                  </tr>
                </thead>
                <tbody className="divide-y text-sm">
                  {productos.map(p => (
                    <tr key={p.id}>
                      <td className="p-3 font-medium">{p.nombre} <span className="block text-xs text-gray-400">{p.categoria}</span></td>
                      <td className="p-3">₡{Number(p.precio).toLocaleString('es-CR')}</td>
                      <td className="p-3">
                        <div className="flex items-center justify-center gap-2">
                          <button onClick={() => cambiarStock(p.id, p.stock, -1)} className="p-1 bg-gray-200 rounded"><Minus size={14}/></button>
                          <span className={`font-bold px-2 ${p.stock === 0 ? "text-red-600" : "text-green-700"}`}>{p.stock}</span>
                          <button onClick={() => cambiarStock(p.id, p.stock, 1)} className="p-1 bg-gray-200 rounded"><Plus size={14}/></button>
                        </div>
                      </td>
                      <td className="p-3 text-right">
                        <button onClick={() => deleteDoc(doc(db, "productos", p.id))} className="text-red-500 p-1"><Trash2 size={16}/></button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {tabAdmin === "clientes" && (
            <div className="space-y-6">
              <form onSubmit={guardarCliente} className="bg-white p-4 rounded-xl shadow-sm grid grid-cols-1 sm:grid-cols-4 gap-3">
                <input type="text" placeholder="Nombre cliente" className="border p-2 rounded" value={nuevoCliente.nombre} onChange={e => setNuevoCliente({...nuevoCliente, nombre: e.target.value})} />
                <input type="tel" placeholder="Teléfono (ej. 88888888)" className="border p-2 rounded" value={nuevoCliente.telefono} onChange={e => setNuevoCliente({...nuevoCliente, telefono: e.target.value})} />
                <input type="number" placeholder="Saldo pendiente (₡)" className="border p-2 rounded" value={nuevoCliente.saldo} onChange={e => setNuevoCliente({...nuevoCliente, saldo: e.target.value})} />
                <button className="bg-rose-600 text-white rounded font-semibold py-2">Agregar Cliente</button>
              </form>

              <div className="bg-white rounded-xl shadow-sm overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="bg-gray-100 text-gray-700">
                    <tr>
                      <th className="p-3">Cliente</th>
                      <th className="p-3">Teléfono</th>
                      <th className="p-3">Saldo Pendiente</th>
                      <th className="p-3 text-right">Acción</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y">
                    {clientes.map(c => (
                      <tr key={c.id}>
                        <td className="p-3 font-medium">{c.nombre}</td>
                        <td className="p-3">
                          <a href={"https://wa" + ".me/506" + c.telefono} target="_blank" rel="noreferrer" className="text-green-600 underline">{c.telefono}</a>
                        </td>
                        <td className={`p-3 font-bold ${c.saldo > 0 ? "text-amber-600" : "text-green-600"}`}>
                          ₡{Number(c.saldo).toLocaleString('es-CR')}
                        </td>
                        <td className="p-3 text-right space-x-2">
                          <button onClick={() => actualizarSaldo(c.id, c.saldo)} className="text-xs bg-blue-100 text-blue-700 px-2 py-1 rounded">Editar saldo</button>
                          <button onClick={() => deleteDoc(doc(db, "clientes", c.id))} className="text-red-500"><Trash2 size={15}/></button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      </div>
    );
  }
  const productosFiltrados = categoriaActiva === "Todas"
    ? productos
    : productos.filter(p => p.categoria === categoriaActiva);

  return (
    <div className="min-h-screen bg-neutral-50">
      <nav className="bg-white shadow-sm sticky top-0 z-20 px-4 py-3 flex justify-between items-center">
        <div>
          <span className="font-bold text-lg sm:text-xl text-rose-700 tracking-tight">Farmasi con Yessenia</span>
          <span className="block text-[10px] text-gray-500 uppercase tracking-widest">Beauty Influencer CR</span>
        </div>
        <button onClick={() => setVerCarrito(true)} className="relative bg-rose-600 text-white px-4 py-2 rounded-full flex items-center gap-2 font-medium shadow">
          <ShoppingCart size={18} />
          <span>₡{totalCarrito.toLocaleString('es-CR')}</span>
          {carrito.length > 0 && (
            <span className="bg-white text-rose-600 text-xs font-bold px-2 py-0.5 rounded-full">
              {carrito.reduce((a, b) => a + b.cantidad, 0)}
            </span>
          )}
        </button>
      </nav>

      <div className="relative h-56 sm:h-72 w-full bg-gradient-to-r from-rose-900 via-rose-700 to-pink-700 overflow-hidden">
        {bannerUrl && <img src={bannerUrl} alt="Presentación" className="w-full h-full object-cover opacity-85" />}
        <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-transparent to-transparent flex flex-col justify-end p-6 text-white">
          <h2 className="text-2xl sm:text-3xl font-bold">Farmasi con Yessenia</h2>
          <p className="text-sm text-rose-100">Nutrición, cuidado personal y belleza hasta la puerta de tu casa.</p>
        </div>
      </div>

      <div className="max-w-6xl mx-auto px-4 py-4 flex gap-2 overflow-x-auto">
        {CATEGORIAS.map(cat => (
          <button
            key={cat}
            onClick={() => setCategoriaActiva(cat)}
            className={`px-4 py-1.5 rounded-full text-sm whitespace-nowrap font-medium transition ${
              categoriaActiva === cat ? "bg-rose-600 text-white shadow-sm" : "bg-white text-gray-700 border"
            }`}
          >
            {cat}
          </button>
        ))}
      </div>

      <main className="max-w-6xl mx-auto px-4 pb-16 grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4">
        {productosFiltrados.map(prod => (
          <div key={prod.id} className="bg-white rounded-2xl shadow-sm overflow-hidden flex flex-col justify-between border border-gray-100">
            <div>
              <div className="relative h-44 bg-gray-100">
                <img src={prod.imagenUrl} alt={prod.nombre} className="w-full h-full object-cover" />
                {prod.stock === 0 && (
                  <span className="absolute top-2 left-2 bg-gray-900/80 text-white text-xs px-2 py-1 rounded">Agotado</span>
                )}
              </div>
              <div className="p-3">
                <span className="text-[11px] text-rose-600 font-semibold">{prod.categoria}</span>
                <h3 className="font-semibold text-gray-800 text-sm line-clamp-2">{prod.nombre}</h3>
                <p className="text-lg font-bold text-gray-900 mt-1">₡{Number(prod.precio).toLocaleString('es-CR')}</p>
              </div>
            </div>
            <div className="p-3 pt-0">
              <button
                disabled={prod.stock === 0}
                onClick={() => agregarAlCarrito(prod)}
                className={`w-full py-2 rounded-xl text-sm font-semibold transition ${
                  prod.stock === 0
                    ? "bg-gray-200 text-gray-400 cursor-not-allowed"
                    : "bg-rose-50 text-rose-700 hover:bg-rose-600 hover:text-white"
                }`}
              >
                {prod.stock === 0 ? "Sin existencias" : "+ Agregar"}
              </button>
            </div>
          </div>
        ))}
      </main>

      <footer className="text-center py-6 text-xs text-gray-400 border-t">
        <p>Farmasi con Yessenia - Distribuidora Independiente Costa Rica</p>
        <button onClick={() => setEsAdminRuta(true)} className="mt-2 text-gray-300 hover:text-gray-500">Admin</button>
      </footer>

      {verCarrito && (
        <div className="fixed inset-0 bg-black/50 z-50 flex justify-end">
          <div className="bg-white w-full max-w-md h-full flex flex-col justify-between p-5">
            <div>
              <div className="flex justify-between items-center border-b pb-3">
                <h3 className="font-bold text-lg">Tu Carrito de Compras</h3>
                <button onClick={() => setVerCarrito(false)} className="text-gray-500 font-bold text-xl">✕</button>
              </div>
              {carrito.length === 0 ? (
                <p className="text-gray-500 text-center mt-10">Aún no has agregado productos.</p>
              ) : (
                <div className="mt-4 space-y-3 max-h-[50vh] overflow-y-auto">
                  {carrito.map(item => (
                    <div key={item.id} className="flex justify-between items-center border-b pb-2">
                      <div>
                        <p className="font-medium text-sm">{item.nombre}</p>
                        <p className="text-xs text-gray-500">{item.cantidad} x ₡{Number(item.precio).toLocaleString('es-CR')}</p>
                      </div>
                      <button onClick={() => setCarrito(carrito.filter(i => i.id !== item.id))} className="text-red-500"><Trash2 size={16}/></button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {carrito.length > 0 && (
              <div className="border-t pt-4 space-y-2.5">
                <div className="flex justify-between font-bold text-lg">
                  <span>Total:</span>
                  <span>₡{totalCarrito.toLocaleString('es-CR')}</span>
                </div>
                <input
                  type="text"
                  placeholder="Tu nombre completo *"
                  className="w-full border p-2 rounded-lg text-sm"
                  value={nombreCliente}
                  onChange={e => setNombreCliente(e.target.value)}
                />
                <input
                  type="text"
                  placeholder="Dirección o punto de entrega (opcional)"
                  className="w-full border p-2 rounded-lg text-sm"
                  value={direccionCliente}
                  onChange={e => setDireccionCliente(e.target.value)}
                />
                <select
                  className="w-full border p-2 rounded-lg text-sm bg-white"
                  value={metodoPago}
                  onChange={e => setMetodoPago(e.target.value)}
                >
                  <option value="SINPE Móvil">Pago por SINPE Móvil</option>
                  <option value="Efectivo contra entrega">Efectivo contra entrega</option>
                  <option value="Transferencia Bancaria">Transferencia Bancaria</option>
                </select>
                <button
                  onClick={enviarPedidoWhatsApp}
                  className="w-full bg-green-600 text-white py-3 rounded-xl font-bold flex items-center justify-center gap-2 hover:bg-green-700"
                >
                  <Send size={18} /> Enviar Pedido por WhatsApp
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
