import { NavLink } from "react-router-dom";
export default function AdminLayout({ title, children }) {
  const links = [["/admin", "Overview"], ["/admin/restaurants", "Restaurants"], ["/admin/orders", "Orders"], ["/admin/inventory", "Inventory"], ["/admin/users", "Customers"], ["/admin/offers", "Offers"], ["/admin/activity", "Activity"], ["/", "Storefront"]];
  return <section className="admin-layout my-4"><div className="admin-heading"><span className="eyebrow">AI FOOD GENIE · BUSINESS</span><h1>{title}</h1></div>
    <nav aria-label="Administration" className="admin-nav">{links.map(([to, label]) => <NavLink end={to === "/admin" || to === "/"} to={to} key={to}>{label}</NavLink>)}</nav>
    {children}
  </section>;
}
