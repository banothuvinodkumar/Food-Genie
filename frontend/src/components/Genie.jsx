import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import api from "../utils/api";
import Fooditem from "./Fooditem";
import Message from "./Message";
const cuisines = ["Indian", "Italian", "American", "Healthy", "Japanese", "Chinese", "Desserts", "Beverages", "Other"];
export default function Genie() {
  const [preferences, setPreferences] = useState({ diet: "any", spiceLevel: "any", maxPrice: 500, cuisines: [] });
  const [query, setQuery] = useState("");
  const [result, setResult] = useState(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    let active = true;
    api.get("/v1/users/preferences").then(({ data }) => { if (active) setPreferences(data.preferences); })
      .catch((error) => { if (active) setError(error.response?.data?.message || "Unable to load taste preferences"); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);
  const update = (field, value) => { setPreferences((previous) => ({ ...previous, [field]: value })); setResult(null); setNotice(""); };
  const save = async () => {
    setBusy(true); setError(""); setNotice("");
    try { await api.put("/v1/users/preferences", preferences); setNotice("Taste preferences saved."); }
    catch (error) { setError(error.response?.data?.message || "Unable to save preferences"); }
    finally { setBusy(false); }
  };
  const recommend = async (event) => {
    event.preventDefault(); setBusy(true); setError(""); setNotice(""); setResult(null);
    try { const { data } = await api.post("/v1/ai/recommendations", { query, preferences }); setResult(data); }
    catch (error) { setError(error.response?.data?.message || "Unable to get recommendations. Please try again."); }
    finally { setBusy(false); }
  };
  return <section className="genie-page my-5">
    <div className="genie-intro"><span className="eyebrow">YOUR FOOD ASSISTANT</span><h1>Ask Food Genie</h1>
      <p>Tell us what you are craving. Get picks from available menus that fit your taste and dish budget.</p></div>
    {error && <Message variant="danger">{error}</Message>}
    {notice && <Message variant="success">{notice}</Message>}
    <form className="genie-form" onSubmit={recommend}>
      <fieldset disabled={loading || busy}>
        <label htmlFor="genie-query">What sounds good?</label>
        <input id="genie-query" className="form-control" maxLength={300} placeholder="A spicy vegetarian dinner, something cheesy, or a light lunch..." value={query} onChange={(event) => setQuery(event.target.value)} />
        <div className="genie-filters">
          <div><label htmlFor="genie-diet">Diet</label><select id="genie-diet" className="form-control" value={preferences.diet} onChange={(event) => update("diet", event.target.value)}>
            <option value="any">Any diet</option><option value="vegetarian">Vegetarian</option><option value="non-vegetarian">Non-vegetarian</option>
          </select></div>
          <div><label htmlFor="genie-budget">Maximum price per dish (INR)</label><input id="genie-budget" type="number" className="form-control" min={1} max={10000} required value={preferences.maxPrice} onChange={(event) => update("maxPrice", Number(event.target.value))} /></div>
          <div><label htmlFor="genie-spice">Spice level</label><select id="genie-spice" className="form-control" value={preferences.spiceLevel} onChange={(event) => update("spiceLevel", event.target.value)}>
            {["any", "mild", "medium", "hot"].map((spice) => <option value={spice} key={spice}>{spice === "any" ? "Any spice level" : spice}</option>)}
          </select></div>
          <div><label htmlFor="genie-cuisine">Cuisine</label><select id="genie-cuisine" className="form-control" value={preferences.cuisines[0] || ""} onChange={(event) => update("cuisines", event.target.value ? [event.target.value] : [])}>
            <option value="">Any cuisine</option>{cuisines.map((cuisine) => <option key={cuisine}>{cuisine}</option>)}
          </select></div>
        </div>
        <button className="btn btn-primary" type="submit">{busy ? "Finding your picks..." : "Get Recommendations"}</button>
        <button className="btn btn-outline-secondary ml-2" type="button" onClick={save}>Save preferences</button>
      </fieldset>
    </form>
    {busy && <p role="status" className="my-3">Finding available dishes that match your taste...</p>}
    {result && <section className="genie-results" aria-live="polite">
      <h2>{result.engine === "groq" ? "Genie's AI picks" : "Your catalogue matches"}</h2>
      <p className={result.engine === "groq" ? "engine-badge" : "fallback-notice"}>{result.message}</p>
      {result.personalized && <p>These picks also consider cuisines from your recent orders.</p>}
      <div className="row">{result.items.map((entry) => <Fooditem key={entry.id} fooditem={entry.food} restaurant={entry.food.restaurant._id} restaurantName={entry.food.restaurant.name} recommendationReason={entry.reason} />)}</div>
      {!result.items.length && <Link to="/">Browse all restaurants</Link>}
    </section>}
  </section>;
}
