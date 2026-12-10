var V=Object.defineProperty,j=Object.defineProperties;var H=Object.getOwnPropertyDescriptors;var w=Object.getOwnPropertySymbols;var q=Object.prototype.hasOwnProperty,O=Object.prototype.propertyIsEnumerable;var E=(t,a,s)=>a in t?V(t,a,{enumerable:!0,configurable:!0,writable:!0,value:s}):t[a]=s,k=(t,a)=>{for(var s in a||(a={}))q.call(a,s)&&E(t,s,a[s]);if(w)for(var s of w(a))O.call(a,s)&&E(t,s,a[s]);return t},A=(t,a)=>j(t,H(a));var L=(t,a)=>{var s={};for(var e in t)q.call(t,e)&&a.indexOf(e)<0&&(s[e]=t[e]);if(t!=null&&w)for(var e of w(t))a.indexOf(e)<0&&O.call(t,e)&&(s[e]=t[e]);return s};import"./store.js";/* empty css   *//* empty css        */import{c as M,q as d,a as W,b as P,o as b,d as C,t as $,e as G,g as r,s as D,f as u,B as J,C as K,D as Q,z as X,h as c,v as z,w as N,x as R,O as Y}from"./store-core.js";import"./vendor-apexcharts.js";document.body.dataset.page="orders";const Z={q:"",status:"all",channel:"all",range:"all",sort:"placedAt",dir:"desc",page:1,pageSize:10,order:""},l=M(Z,{numeric:["page","pageSize"]}),U=s=>{var e=s,{order:t}=e,a=L(e,["order"]);return a},p=d('[data-widget="orders"]'),o=d("[data-filters]");let v=null;const tt=[{key:"id",label:"Order",sort:"id"},{key:"placedAt",label:"Placed",sort:"placedAt"},{key:"customer",label:"Customer",sort:"customer"},{key:"channel",label:"Channel"},{key:"items",label:"Items",sort:"items",align:"end",wide:!0},{key:"payment",label:"Payment",wide:!0},{key:"status",label:"Status",sort:"status"},{key:"total",label:"Total",sort:"total",align:"end"}],x="d-none d-lg-table-cell";function et(t,a){const s=`${t.align==="end"?"text-end":""} ${t.wide?x:""}`;if(!t.sort)return c`<th scope="col" class="${s}">${t.label}</th>`;const e=a.sort===t.sort,n=e?a.dir==="asc"?"ascending":"descending":"none",i=e?a.dir==="asc"?"sort-up":"sort-down":"arrow-down-up";return c`<th scope="col" class="${s}" aria-sort="${n}">
    <button type="button" class="sort-btn ${e?"is-sorted":""}" data-sort="${t.sort}">
      ${t.label}<i class="bi bi-${i}" aria-hidden="true"></i>
    </button>
  </th>`}function at(t,a){const s=z(v.asOf);return c`<div class="table-responsive">
    <table class="table table-hover table-store table-stack align-middle">
      <thead><tr>${tt.map(e=>et(e,a))}</tr></thead>
      <tbody>
        ${t.map(e=>c`<tr data-order="${e.id}" class="${a.order===e.id?"table-active":""}">
            <td data-label="Order"><button type="button" class="btn btn-link p-0 order-id" data-open-order="${e.id}">${e.id}</button></td>
            <td data-label="Placed">
              <span class="d-none d-md-block">${r.dateTime(e.placedAt)}</span>
              <time class="small text-muted" datetime="${e.placedAt}" title="${r.dateTime(e.placedAt)}">${r.relative(e.placedAt,s)}</time>
            </td>
            <td data-label="Customer">
              <span class="d-block text-body-emphasis">${e.customer.name}</span>
              <span class="small text-muted">${e.customer.city}${e.customer.type==="business"?", business":""}</span>
            </td>
            <td data-label="Channel">${N(e.channel)}</td>
            <td data-label="Items" class="text-end num ${x}">${e.items}</td>
            <td data-label="Payment" class="${x}">${e.payment}</td>
            <td data-label="Status">${R(e.status)}</td>
            <td data-label="Total" class="text-end num fw-semibold">${r.currency(e.total)}</td>
          </tr>`)}
      </tbody>
    </table>
  </div>`}function I(t,a){const s=[["all","All"],...Object.entries(Y).map(([e,n])=>[e,n.label])];u(d("[data-status-tabs]"),s.map(([e,n])=>{var i;return c`<li class="nav-item">
        <button type="button" class="nav-link ${a.status===e?"active":""}" data-status="${e}" aria-pressed="${a.status===e}">
          ${n}<span class="tab-count">${r.number((i=t==null?void 0:t[e])!=null?i:0)}</span>
        </button>
      </li>`}))}function st(t){return t.q||t.status!=="all"||t.channel!=="all"||t.range!=="all"}const nt=W(p,{name:"Orders",load:(t,a)=>C.get("/orders",t,{signal:a}),skeleton:()=>D(8,{withBar:!1}),isEmpty:t=>t.data.length===0,empty:t=>(I(t.facets.status,l.get()),d("[data-results-label]").textContent="No matching orders",u(d("[data-pagination]"),""),"No orders match these filters. Try a wider date range or clear the filters."),render(t,a,s){const e=k(k({},l.get()),s);u(a,at(t.data,e)),I(t.facets.status,e);const{page:n,pageSize:i,total:f}=t.pagination,_=(n-1)*i+1,F=Math.min(n*i,f);d("[data-results-label]").textContent=`Showing ${r.number(_)} to ${r.number(F)} of ${r.number(f)} orders`,d("[data-orders-summary]").textContent=st(e)?`${r.number(f)} matching orders, ${r.currency(t.summary.netValue)} net value`:`${r.number(f)} orders in the last 12 months, ${r.currency(t.summary.netValue)} net value`,u(d("[data-pagination]"),J(t.pagination,{label:"Orders pages"})),n!==e.page&&l.sync({page:n})}});function rt(t){document.activeElement!==o.q&&(o.q.value=t.q),o.channel.value=t.channel,o.range.value=t.range,d("[data-page-size]").value=String(t.pageSize);const a=d("#global-search");a&&document.activeElement!==a&&(a.value=t.q)}function B(){const t=l.get();rt(t),nt.refresh(U(t))}const S=d("#order-drawer"),h=d("[data-drawer-body]");let m=null,g=null;function dt(t){const a=z(v.asOf),s=t.customer,e=new Set(["cancelled","refunded"]);return c`
    <div class="drawer-section">
      <div class="d-flex flex-wrap align-items-center gap-2 mb-3">
        ${R(t.status)}
        ${N(t.channel)}
      </div>
      <dl class="kv-list">
        <dt>Placed</dt><dd>${r.dateTime(t.placedAt)} (${r.relative(t.placedAt,a)})</dd>
        <dt>Payment</dt><dd>${t.payment}</dd>
        <dt>Ship to</dt><dd>${s.city}, ${s.state}</dd>
      </dl>
    </div>

    <div class="drawer-section">
      <h3 class="drawer-section-title">Items</h3>
      <ul class="list-unstyled line-items mb-3">
        ${t.items.map(n=>c`<li>
            <div>
              <a class="line-name" href="products.html?product=${encodeURIComponent(n.productId)}">${n.name}</a>
              <div class="line-meta">${n.sku}, ${n.pack}. ${n.qty} x ${r.currency(n.unitPrice)}</div>
            </div>
            <span class="line-total">${r.currency(n.lineTotal)}</span>
          </li>`)}
      </ul>
      <dl class="kv-list">
        <dt>Subtotal</dt><dd>${r.currency(t.subtotal)}</dd>
        ${t.discount?c`<dt>Discount</dt><dd>-${r.currency(t.discount)}</dd>`:""}
        <dt>Shipping</dt><dd>${t.shipping?r.currency(t.shipping):"Free"}</dd>
        <dt class="kv-total">Total</dt><dd class="kv-total">${r.currency(t.total)}</dd>
      </dl>
    </div>

    <div class="drawer-section">
      <h3 class="drawer-section-title">Customer</h3>
      <p class="mb-1 fw-semibold text-body-emphasis">${s.name}</p>
      <p class="small text-muted mb-3">${s.email}</p>
      <dl class="kv-list">
        <dt>Customer since</dt><dd>${r.date(s.joinedAt)}</dd>
        <dt>Orders</dt><dd>${r.number(s.ordersCount)}</dd>
        <dt>Lifetime value</dt><dd>${r.currency(s.lifetimeValue)}</dd>
      </dl>
      <a class="btn btn-sm btn-outline-primary mt-3" href="orders.html?q=${encodeURIComponent(s.name)}">
        <i class="bi bi-person-lines-fill me-1" aria-hidden="true"></i>All orders from this customer
      </a>
    </div>

    <div class="drawer-section">
      <h3 class="drawer-section-title">Progress</h3>
      <ol class="list-unstyled timeline mb-0">
        ${t.timeline.map(n=>c`<li class="${e.has(n.status)?"is-negative":""}">
            <span class="timeline-label d-block">${n.label}</span>
            ${n.at?c`<span class="timeline-time">${r.dateTime(n.at)}</span>`:""}
          </li>`)}
      </ol>
    </div>

    <div class="drawer-section d-flex flex-wrap gap-2">
      <button type="button" class="btn btn-outline-secondary btn-sm" data-copy-id="${t.id}">
        <i class="bi bi-clipboard me-1" aria-hidden="true"></i>Copy order ID
      </button>
    </div>`}async function y(t){var a;if(t){m!=null||(m=window.bootstrap.Offcanvas.getOrCreateInstance(S)),d("#order-drawer-title").textContent=t,d("[data-drawer-subtitle]").textContent="Loading order details",u(h,D(6,{withBar:!1})),m.show(),l.sync({order:t}),P("tr[data-order]").forEach(s=>s.classList.toggle("table-active",s.dataset.order===t)),g==null||g.abort(),g=new AbortController;try{const s=await C.get(`/orders/${encodeURIComponent(t)}`,{},{signal:g.signal});d("[data-drawer-subtitle]").textContent=`${s.customer.name}, ${r.number(s.items.reduce((e,n)=>e+n.qty,0))} items`,u(h,dt(s))}catch(s){if((s==null?void 0:s.name)==="AbortError")return;d("[data-drawer-subtitle]").textContent="",u(h,K(`Order ${t}`,s)),(a=h.querySelector("[data-retry]"))==null||a.addEventListener("click",()=>y(t),{once:!0})}}}S.addEventListener("hidden.bs.offcanvas",()=>{l.sync({order:""}),P("tr.table-active").forEach(t=>t.classList.remove("table-active"))});b(h,"click","[data-copy-id]",async(t,a)=>{try{await navigator.clipboard.writeText(a.dataset.copyId),$(`Copied ${a.dataset.copyId}`,{variant:"success"})}catch(s){$("Copy is blocked in this browser. Select the ID in the title instead.",{variant:"warning"})}});b(p,"click","[data-status]",(t,a)=>l.set({status:a.dataset.status,page:1}));b(p,"click","[data-sort]",(t,a)=>{const s=l.get(),e=a.dataset.sort,n=s.sort===e?s.dir==="asc"?"desc":"asc":e==="customer"||e==="id"?"asc":"desc";l.set({sort:e,dir:n,page:1})});b(p,"click","[data-page]",(t,a)=>{l.set({page:Number(a.dataset.page)}),p.scrollIntoView({behavior:"smooth",block:"start"})});b(p,"click","[data-open-order]",(t,a)=>{t.stopPropagation(),y(a.dataset.openOrder)});b(p,"click","tr[data-order]",(t,a)=>{t.target.closest("a, button")||y(a.dataset.order)});const lt=Q(t=>l.set({q:t.trim(),page:1},{replace:!0}),300);o.q.addEventListener("input",()=>lt(o.q.value));o.addEventListener("submit",t=>{t.preventDefault(),l.set({q:o.q.value.trim(),page:1})});o.channel.addEventListener("change",()=>l.set({channel:o.channel.value,page:1}));o.range.addEventListener("change",()=>l.set({range:o.range.value,page:1}));d("[data-reset]").addEventListener("click",()=>l.set({q:"",status:"all",channel:"all",range:"all",page:1}));d("[data-page-size]").addEventListener("change",t=>l.set({pageSize:Number(t.target.value),page:1}));var T;(T=d(".topbar-search"))==null||T.addEventListener("submit",t=>{t.preventDefault(),l.set({q:d("#global-search").value.trim(),page:1})});d("[data-export]").addEventListener("click",async t=>{const a=t.currentTarget;a.disabled=!0;try{const{data:s,count:e,generatedAt:n}=await C.get("/orders/export",U(A(k({},l.get()),{page:void 0,pageSize:void 0})));if(!e){$("Nothing to export with these filters.",{variant:"warning"});return}G(`leafline-orders-${n}.csv`,s,[{key:"id",label:"Order"},{key:"placedAt",label:"Placed at (IST)"},{label:"Customer",value:i=>i.customer.name},{label:"City",value:i=>i.customer.city},{label:"Channel",value:i=>i.channel.name},{key:"payment",label:"Payment"},{key:"status",label:"Status"},{key:"items",label:"Items"},{key:"total",label:"Total (INR)"}]),$(`Exported ${r.number(e)} orders`,{variant:"success"})}catch(s){$(`Export failed: ${s.message}`,{variant:"danger"})}finally{a.disabled=!1}});l.subscribe(t=>{B(),t.order&&!S.classList.contains("show")&&y(t.order),!t.order&&S.classList.contains("show")&&(m==null||m.hide())});async function it(){try{v=await X(),u(o.channel,c`<option value="all">All channels</option>${v.channels.map(t=>c`<option value="${t.id}">${t.name}</option>`)}`)}catch(t){v={asOf:new Date().toISOString().slice(0,10)}}B(),l.get().order&&y(l.get().order)}it();
