import { useEffect, useState } from "react";
import { useSelector } from "react-redux";
import api from "../../utils/api";
import AdminLayout from "./AdminLayout";
import Message from "../Message";
export default function AdminUsers() {
  const current = useSelector((state) => state.user.user);
  const [users, setUsers] = useState([]);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [search, setSearch] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    let active = true;
    api.get("/v1/admin/users").then(({ data }) => { if (active) setUsers(data.users); }).catch((error) => { if (active) setError(error.response?.data?.message || "Unable to load customers"); });
    return () => { active = false; };
  }, []);
  const changeRole = async (user, role) => {
    if (!window.confirm("Change " + user.name + "'s role to " + role + "?")) return;
    setBusy(true); setError(""); setNotice("");
    try {
      const { data } = await api.patch("/v1/admin/users/" + user._id + "/role", { role });
      setUsers((users) => users.map((entry) => entry._id === user._id ? { ...entry, ...data.user } : entry));
      setNotice("User role updated.");
    } catch (error) { setError(error.response?.data?.message || "Unable to change role"); }
    finally { setBusy(false); }
  };
  return <AdminLayout title="Customers & access">
    {error && <Message variant="danger">{error}</Message>}{notice && <Message variant="success">{notice}</Message>}
    <input className="form-control mb-3" aria-label="Search customers" placeholder="Search customers..." value={search} onChange={(event) => setSearch(event.target.value)} />
    <div className="table-responsive"><table className="table"><thead><tr><th>Name</th><th>Email</th><th>Orders</th><th>Joined</th><th>Access</th></tr></thead><tbody>
      {users.filter((user) => (user.name + " " + user.email).toLowerCase().includes(search.toLowerCase())).map((user) => <tr key={user._id}><td>{user.name}</td><td>{user.email}</td><td>{user.orders}</td><td>{new Date(user.createdAt).toLocaleDateString()}</td><td>
        <select className="form-control" aria-label={"Role for " + user.name} disabled={busy || user._id === current._id} value={user.role} onChange={(event) => changeRole(user, event.target.value)}>
          <option value="user">Customer</option><option value="admin">Admin</option>{user.role === "restaurant-owner" && <option value="restaurant-owner">Restaurant owner</option>}
        </select></td></tr>)}
    </tbody></table></div>
  </AdminLayout>;
}
