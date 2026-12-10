var H=Object.defineProperty;var p=Object.getOwnPropertySymbols;var x=Object.prototype.hasOwnProperty,S=Object.prototype.propertyIsEnumerable;var k=(t,a,e)=>a in t?H(t,a,{enumerable:!0,configurable:!0,writable:!0,value:e}):t[a]=e,g=(t,a)=>{for(var e in a||(a={}))x.call(a,e)&&k(t,e,a[e]);if(p)for(var e of p(a))S.call(a,e)&&k(t,e,a[e]);return t};var C=(t,a)=>{var e={};for(var s in t)x.call(t,s)&&a.indexOf(s)<0&&(e[s]=t[s]);if(t!=null&&p)for(var s of p(t))a.indexOf(s)<0&&S.call(t,s)&&(e[s]=t[s]);return e};import"./store.js";/* empty css   *//* empty css        */import{c as N,a as R,q as i,b as f,D as U,o as P,d as L,h as r,l as B,s as M,f as u,g as o,n as V,C as A,z as F,u as w,x as T,r as _}from"./store-core.js";import"./vendor-apexcharts.js";const O="leafline.productView",K=(()=>{try{return localStorage.getItem(O)==="list"?"list":"grid"}catch(t){return"grid"}})(),n=N({q:"",category:"all",stock:"all",sort:"popular",view:K,product:""}),W=s=>{var d=s,{view:t,product:a}=d,e=C(d,["view","product"]);return e},D={black:"cup-hot",green:"cup-hot","oolong-white":"cup-hot",chai:"cup-straw",herbal:"flower1",teaware:"cup",gifts:"gift"},Y='<svg class="tin-mark" viewBox="0 0 28 28" aria-hidden="true"><path d="M5 25C5 13.4 13.4 4 26 4c0 12.6-9.4 21-21 21Z" fill="#fff"/></svg>';let v=null;function I(t,{large:a=!1}={}){return r`<div class="product-tin tin-${t.category}">
    ${_(Y)}
    <i class="bi bi-${D[t.category]||"box"} ${a?"fs-2":"fs-4"} position-relative" aria-hidden="true"></i>
    <span class="tin-pack">${t.pack}</span>
  </div>`}function j(t){const a=t.stock,e=Math.min(1,a.onHand/Math.max(1,a.reorderPoint*2)),s=a.status==="ok"?"":a.status==="low"?"bg-warning":"bg-danger";return r`<div class="product-stock">
    <div class="product-stock-row">
      ${w(a.status)}
      <span>${o.number(a.onHand)} on hand</span>
    </div>
    <div class="progress meter-bar" role="presentation"><div class="progress-bar ${s}" style="width:${Math.max(2,e*100).toFixed(1)}%"></div></div>
  </div>`}function z(t){return r`<div class="product-grid">
    ${t.map(a=>r`<button type="button" class="product-card" data-product="${a.id}" aria-label="${a.name}, ${o.currency(a.price)}, ${a.stock.onHand} on hand. Open details">
        ${I(a)}
        <div class="product-body">
          <p class="product-name">${a.name}</p>
          <p class="product-origin">${a.categoryName}, ${a.origin}</p>
          <div class="product-price-row">
            <span class="product-price">${o.currency(a.price)}</span>
            <span class="product-sold">${o.number(a.units30d)} sold in 30 days</span>
          </div>
          ${j(a)}
        </div>
      </button>`)}
  </div>`}function G(t){return r`<div class="card"><div class="card-body p-0 p-md-3"><div class="table-responsive">
    <table class="table table-hover table-store align-middle mb-0">
      <thead><tr>
        <th scope="col">Product</th>
        <th scope="col">Category</th>
        <th scope="col" class="text-end">Price</th>
        <th scope="col" class="text-end">Margin</th>
        <th scope="col" class="text-end">Sold (30d)</th>
        <th scope="col" class="text-end">Revenue (30d)</th>
        <th scope="col">Stock</th>
      </tr></thead>
      <tbody>
        ${t.map(a=>r`<tr data-product="${a.id}" style="cursor:pointer">
            <td>
              <div class="d-flex align-items-center gap-3">
                <span class="product-thumb tin-${a.category} d-inline-flex align-items-center justify-content-center text-white" aria-hidden="true"><i class="bi bi-${D[a.category]||"box"}"></i></span>
                <div>
                  <button type="button" class="btn btn-link p-0 fw-semibold text-start text-decoration-none" data-product="${a.id}">${a.name}</button>
                  <div class="small text-muted">${a.sku}, ${a.pack}</div>
                </div>
              </div>
            </td>
            <td>${a.categoryName}</td>
            <td class="text-end num">${o.currency(a.price)}</td>
            <td class="text-end num">${o.percent(a.margin,0)}</td>
            <td class="text-end num">${o.number(a.units30d)}</td>
            <td class="text-end num">${o.currency(a.revenue30d)}</td>
            <td>
              <div class="d-flex flex-column gap-1">
                ${w(a.stock.status)}
                <span class="small text-muted num">${o.number(a.stock.onHand)} on hand, reorder at ${o.number(a.stock.reorderPoint)}</span>
              </div>
            </td>
          </tr>`)}
      </tbody>
    </table>
  </div></div></div>`}function E(t,a){const e=[{id:"all",name:"All"},...v.categories];u(i("[data-category-chips]"),e.map(s=>{var d;return r`
        <input type="radio" class="btn-check" name="category" id="cat-${s.id}" value="${s.id}" autocomplete="off" ${a.category===s.id?"checked":""}>
        <label class="btn btn-outline-primary filter-chip" for="cat-${s.id}">${s.name}<span class="tab-count">${(d=t.category[s.id])!=null?d:0}</span></label>`}))}const Z=R(i('[data-widget="products"]'),{name:"Products",load:(t,a)=>L.get("/products",t,{signal:a}),skeleton:()=>r`<div class="product-grid">${[1,2,3,4,5,6,7,8].map(()=>r`<div class="card mb-0">${B(104)}<div class="p-3">${M(2,{withBar:!1})}</div></div>`)}</div>`,isEmpty:t=>t.total===0,empty:(t,a)=>(v&&E(t.facets,g(g({},n.get()),a)),"No products match. Clear the search or pick another category."),render(t,a){const e=n.get();E(t.facets,e),u(a,e.view==="list"?G(t.data):z(t.data));const s=t.data.filter(d=>d.stock.status!=="ok").length;i("[data-products-summary]").textContent=`${o.number(t.total)} products shown, ${s} at or below reorder point`}}),m=i("#product-modal"),l=i("[data-product-detail]");let c=null;function J(t){const a=Math.max(1,...t.map(e=>e.units));return r`<div class="week-bars" role="img" aria-label="Units sold per week for the last 12 weeks">
      ${t.map(e=>r`<span class="week-bar" tabindex="0" style="height:${Math.max(2,e.units/a*100).toFixed(1)}%"
          data-bs-toggle="tooltip" data-bs-title="${o.shortDate(e.start)} to ${o.shortDate(e.end)}: ${e.units} units"
          aria-label="${o.shortDate(e.start)} to ${o.shortDate(e.end)}: ${e.units} units"></span>`)}
    </div>
    <div class="week-axis"><span>${o.shortDate(t[0].start)}</span><span>${o.shortDate(t[t.length-1].end)}</span></div>`}function Q(t){const a=t.stock,e=a.status==="out"?"Sold out":a.daysOfCover===null?"No sales":`${o.decimal(a.daysOfCover)} days`;return r`
    ${I(t,{large:!0})}
    <div class="modal-header border-0 pb-0 align-items-start">
      <div>
        <h2 class="modal-title h4 mb-1" id="product-modal-title">${t.name}</h2>
        <p class="text-muted mb-0">${t.categoryName}, ${t.origin}. SKU ${t.sku}</p>
      </div>
      <button type="button" class="btn-close" data-bs-dismiss="modal" aria-label="Close product details"></button>
    </div>
    <div class="modal-body pt-2">
      <div class="d-flex flex-wrap align-items-center gap-3">
        <span class="product-price fs-3">${o.currency(t.price)}</span>
        <span class="text-muted">Cost ${o.currency(t.cost)}, margin ${o.percent(t.margin,0)}</span>
        <span class="ms-auto">${w(a.status)}</span>
      </div>

      <div class="stat-tiles">
        <div><div class="stat-label">Sold, last 30 days</div><div class="stat-value">${o.number(t.units30d)} units</div></div>
        <div><div class="stat-label">Revenue, last 30 days</div><div class="stat-value">${o.currency(t.revenue30d)}</div></div>
        <div><div class="stat-label">Stock left at this pace</div><div class="stat-value">${e}</div></div>
      </div>

      <h3 class="drawer-section-title mt-4">Units sold per week</h3>
      ${J(t.weeklyUnits)}

      <h3 class="drawer-section-title mt-4">Stock</h3>
      <div class="product-stock-row mb-1">
        <span>${o.number(a.onHand)} on hand</span>
        <span>Reorder point ${o.number(a.reorderPoint)}</span>
      </div>
      <div class="progress meter-bar" role="progressbar" aria-label="Stock against twice the reorder point" aria-valuenow="${a.onHand}" aria-valuemin="0" aria-valuemax="${a.reorderPoint*2}">
        <div class="progress-bar ${a.status==="ok"?"":a.status==="low"?"bg-warning":"bg-danger"}" style="width:${Math.max(2,Math.min(100,a.onHand/(a.reorderPoint*2)*100)).toFixed(1)}%"></div>
      </div>

      <h3 class="drawer-section-title mt-4">Latest orders with this product</h3>
      ${t.recentOrders.length?r`<ul class="list-unstyled line-items mb-0">
            ${t.recentOrders.map(s=>r`<li>
                <div>
                  <a class="line-name" href="orders.html?order=${encodeURIComponent(s.id)}">${s.id}</a>
                  <div class="line-meta">${s.customer.name}, ${o.dateTime(s.placedAt)}. ${s.qty} x</div>
                </div>
                <span>${T(s.status)}</span>
              </li>`)}
          </ul>`:r`<p class="text-muted mb-0">No orders in the last 12 months.</p>`}
    </div>`}async function b(t){var a;if(t){c!=null||(c=window.bootstrap.Modal.getOrCreateInstance(m)),u(l,r`<div class="p-4">${M(5)}</div>`),c.show(),n.sync({product:t});try{const e=await L.get(`/products/${encodeURIComponent(t)}`);u(l,Q(e)),V(l)}catch(e){u(l,r`<div class="modal-body">${A(`Product ${t}`,e)}</div>`),(a=l.querySelector("[data-retry]"))==null||a.addEventListener("click",()=>b(t),{once:!0})}}}m.addEventListener("hidden.bs.modal",()=>{f('[data-bs-toggle="tooltip"]',l).forEach(t=>{var a;return(a=window.bootstrap.Tooltip.getInstance(t))==null?void 0:a.dispose()}),n.sync({product:""})});const h=i("[data-product-search]"),$=i("[data-stock-filter]"),y=i("[data-sort]");function X(t){document.activeElement!==h&&(h.value=t.q),$.value=t.stock,y.value=t.sort,f('input[name="view"]').forEach(a=>a.checked=a.value===t.view)}function q(){const t=n.get();X(t),Z.refresh(W(t))}h.addEventListener("input",U(()=>n.set({q:h.value.trim()},{replace:!0}),250));$.addEventListener("change",()=>n.set({stock:$.value}));y.addEventListener("change",()=>n.set({sort:y.value}));P(i("[data-category-chips]"),"change",'input[name="category"]',(t,a)=>n.set({category:a.value}));f('input[name="view"]').forEach(t=>t.addEventListener("change",()=>{try{localStorage.setItem(O,t.value)}catch(a){}n.set({view:t.value})}));P(i('[data-widget="products"]'),"click","[data-product]",(t,a)=>{t.stopPropagation(),b(a.dataset.product)});n.subscribe(t=>{q(),t.product&&!m.classList.contains("show")&&b(t.product),!t.product&&m.classList.contains("show")&&(c==null||c.hide())});async function tt(){try{v=await F()}catch(t){v={categories:[],asOf:new Date().toISOString().slice(0,10)}}q(),n.get().product&&b(n.get().product)}tt();
