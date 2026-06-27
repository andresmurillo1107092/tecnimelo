/* ==========================================================================
1. CONFIGURACIÓN GLOBAL Y CONEXIÓN CON GOOGLE SHEETS API
   ========================================================================== */
const SHEET_ID = '1XGZAH3Y0o774VSlr8JQ-Ww7rFXak5et4OxQkoPAkZZM'; 
const SHEET_TITLE = 'Hoja 1';
const DATA_URL = `https://docs.google.com/spreadsheets/d/${SHEET_ID}/gviz/tq?tqx=out:json&sheet=${SHEET_TITLE}`;

let carrito = JSON.parse(localStorage.getItem('cartBackup')) || [];

document.addEventListener("DOMContentLoaded", () => {
    const productsGrid = document.getElementById("productsGrid");
    
    if (productsGrid) {
        inicializarComponentesCatalogo();
        cargarInventarioDesdeSheets();
    } else {
        inicializarCarruselBanner();
    }
    
    actualizarInterfazCarrito();
    inicializarBotonCheckout();
});

/* ==========================================================================
2. MÓDULO: NAVEGACIÓN INTER-PÁGINAS
   ========================================================================== */
function abrirCatalogo(categoriaSeleccionada) {
    localStorage.setItem('categoriaDestino', categoriaSeleccionada.trim().toLowerCase());
    window.location.href = 'productos.html'; 
}

/* ==========================================================================
3. MÓDULO: CATÁLOGO DINÁMICO & RENDERING
   ========================================================================== */
function inicializarComponentesCatalogo() {
    const openCartBtn = document.getElementById("openCartBtn");
    const closeCartBtn = document.getElementById("closeCartBtn");
    const cartSidebar = document.getElementById("cartSidebar");
    const catalogTitle = document.getElementById("catalogTitle");   
    const categoriaActual = localStorage.getItem('categoriaDestino') || 'computadoras';
    if (catalogTitle) catalogTitle.innerText = categoriaActual.toUpperCase();
    if (openCartBtn && cartSidebar) {
        openCartBtn.addEventListener("click", (e) => {
            e.preventDefault();
            cartSidebar.classList.add("open");
        });
    }
    if (closeCartBtn && cartSidebar) {
        closeCartBtn.addEventListener("click", () => cartSidebar.classList.remove("open"));
    }
}
async function cargarInventarioDesdeSheets() {
    const productsGrid = document.getElementById("productsGrid");
    const categoriaFiltro = localStorage.getItem('categoriaDestino') || 'computadoras';

    try {
        const respuesta = await fetch(DATA_URL);
        const texto = await respuesta.text();
        
        const jsonClasificado = JSON.parse(texto.substr(47).slice(0, -2));
        const filas = jsonClasificado.table.rows;

        // CORRECCIÓN DE ÍNDICES SEGÚN TU EXCEL REAL
        const listadoProductos = filas.map(fila => ({
            categoria: fila.c[0] ? String(fila.c[0].v).trim().toLowerCase() : '',
            nombre: fila.c[1] ? String(fila.c[1].v).trim() : 'Artículo Desconocido',
            precio: fila.c[3] ? Number(fila.c[3].v) : 0,
            imagen: fila.c[2] ? String(fila.c[2].v).trim() : 'https://via.placeholder.com/300',
            stock: fila.c[4] ? Number(fila.c[4].v) : 0
        })).filter(p => p.categoria === categoriaFiltro.toLowerCase());

        productsGrid.innerHTML = ""; 

        if (listadoProductos.length === 0) {
            productsGrid.innerHTML = `<div class="loading-pulse" style="color:var(--neon-magenta)">0 PRODUCTOS ENCONTRADOS EN ESTA DIVISIÓN.</div>`;
            return;
        }

        listadoProductos.forEach(prod => {
            const card = document.createElement("div");
            card.classList.add("product-card");
            
            card.innerHTML = `
                <div class="product-img-box">
                    <img src="${prod.imagen}" alt="${prod.nombre}" onerror="this.src='https://via.placeholder.com/300'">
                </div>
                <div class="product-info">
                    <h4>${prod.nombre}</h4>
                    <p class="product-stock">DISPONIBLE: <span>${prod.stock} UNID</span></p>
                    <div class="product-price-box">
                        <span class="product-price">$${prod.precio.toLocaleString()}</span>
                        <button class="btn-add-cart" data-nombre="${encodeURIComponent(prod.nombre)}" data-precio="${prod.precio}">AGREGAR</button>
                    </div>
                </div>
            `;
            productsGrid.appendChild(card);
        });

        // Escuchador de clicks corregido dentro del contenedor principal
        productsGrid.addEventListener("click", (e) => {
            if (e.target && e.target.classList.contains("btn-add-cart")) {
                const nombre = decodeURIComponent(e.target.getAttribute("data-nombre"));
                const precio = Number(e.target.getAttribute("data-precio"));
                agregarAlCarrito(nombre, precio);
            }
        });

    } catch (error) {
        console.error("Error en la matriz de datos:", error);
        if (productsGrid) {
            productsGrid.innerHTML = `<div class="loading-pulse" style="color:red">FALLO CRÍTICO EN EL ENLACE DE DATOS.</div>`;
        }
    }
}

/* ==========================================================================
4. MÓDULO: CARRITO Y LOGÍTICA MATEMÁTICA
   ========================================================================== */
function agregarAlCarrito(nombre, precio) {
    const idUnico = btoa(unescape(encodeURIComponent(nombre)));
    const itemExistente = carrito.find(item => item.id === idUnico);

    if (itemExistente) {
        itemExistente.cantidad += 1;
    } else {
        carrito.push({ id: idUnico, nombre: nombre, precio: precio, cantidad: 1 });
    }

    actualizarInterfazCarrito();
    const cartSidebar = document.getElementById("cartSidebar");
    if (cartSidebar) cartSidebar.classList.add("open");
}

function eliminarDelCarrito(idEncriptado) {
    carrito = carrito.filter(item => item.id !== idEncriptado);
    actualizarInterfazCarrito();
}

function actualizarInterfazCarrito() {
    localStorage.setItem('cartBackup', JSON.stringify(carrito));

    const cartBadge = document.getElementById("cartCount");
    const totalUnidades = carrito.reduce((suma, item) => suma + item.cantidad, 0);
    if (cartBadge) cartBadge.innerText = totalUnidades;

    const cartItemsContainer = document.getElementById("cartItems");
    if (!cartItemsContainer) return; 

    cartItemsContainer.innerHTML = "";

    if (carrito.length === 0) {
        cartItemsContainer.innerHTML = `<p class="empty-cart-text">El carrito está vacío. Configura tu arsenal.</p>`;
        actualizarCalculosMonetarios(0);
        return;
    }

    carrito.forEach(item => {
        const itemRow = document.createElement("div");
        itemRow.classList.add("cart-item");
        itemRow.innerHTML = `
            <div class="cart-item-details">
                <h5>${item.nombre} (x${item.cantidad})</h5>
                <p>$${(item.precio * item.cantidad).toLocaleString()}</p>
            </div>
            <button class="btn-remove-item" data-id="${item.id}">🗑️</button>
        `;
        cartItemsContainer.appendChild(itemRow);
    });

    // Evento para eliminar
    cartItemsContainer.querySelectorAll(".btn-remove-item").forEach(btn => {
        btn.addEventListener("click", (e) => {
            const idTarget = e.currentTarget.getAttribute("data-id");
            eliminarDelCarrito(idTarget);
        });
    });

    const subtotal = carrito.reduce((suma, item) => suma + (item.precio * item.cantidad), 0);
    actualizarCalculosMonetarios(subtotal);
}

function actualizarCalculosMonetarios(subtotal) {
    const factorIva = 0.19;
    const iva = subtotal * factorIva;
    const totalNeto = subtotal + iva;

    const subtotalEl = document.getElementById("subtotalPrice");
    const ivaEl = document.getElementById("ivaPrice");
    const totalEl = document.getElementById("totalPrice");

    if (subtotalEl) subtotalEl.innerText = `$${subtotal.toLocaleString()}`;
    if (ivaEl) ivaEl.innerText = `$${Math.round(iva).toLocaleString()}`;
    if (totalEl) totalEl.innerText = `$${Math.round(totalNeto).toLocaleString()}`;
}

function inicializarBotonCheckout() {
    const checkoutBtn = document.getElementById("checkoutBtn");
    if (checkoutBtn) {
        checkoutBtn.addEventListener("click", () => {
            alert("Iniciando protocolo de pago seguro... Estableciendo enlace de pasarela.");
        });
    }
}

/* ==========================================================================
5. MÓDULO: BANNER (INDEX)
   ========================================================================== */
function inicializarCarruselBanner() {
    const slides = document.querySelectorAll(".slide");
    const dots = document.querySelectorAll(".dot");
    const nextBtn = document.getElementById("nextBtn");
    const prevBtn = document.getElementById("prevBtn");
    
    if (!nextBtn || !prevBtn || slides.length === 0) return; 
    
    let currentIndex = 0;
    let carouselInterval;

    function changeSlide(index) {
        slides.forEach(s => s.classList.remove("active"));
        dots.forEach(d => d.classList.remove("active"));
        
        if (index >= slides.length) currentIndex = 0;
        else if (index < 0) currentIndex = slides.length - 1;
        else currentIndex = index;
        
        slides[currentIndex].classList.add("active");
        if (dots[currentIndex]) dots[currentIndex].classList.add("active");
    }

    nextBtn.addEventListener("click", () => { changeSlide(currentIndex + 1); resetInterval(); });
    prevBtn.addEventListener("click", () => { changeSlide(currentIndex - 1); resetInterval(); });
    dots.forEach((d, i) => d.addEventListener("click", () => { changeSlide(i); resetInterval(); }));
    
    function startInterval() { carouselInterval = setInterval(() => changeSlide(currentIndex + 1), 5000); }
    function resetInterval() { clearInterval(carouselInterval); startInterval(); }
    startInterval();
}