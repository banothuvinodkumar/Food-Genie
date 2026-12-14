import { useEffect, useRef, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { Link, useParams } from "react-router-dom";
import { toggleVegOnly } from "../redux/slices/restaurantSlice";
import { createRestaurant, getRestaurants } from "../redux/actions/restaurantAction";
import Restaurant from "./Restaurant";
import Loader from "./layout/Loader";
import Message from "./Message";
import { restaurantCuisine, restaurantReviews } from "../utils/restaurantReviews";
import './css/home.css';

const cravings = [
  ['All cravings', 'chickpea-bowl.jpg'], ['Indian', 'chicken-biryani.jpg'],
  ['Italian', 'margherita-pizza.jpg'], ['Burgers', 'chicken-burger.jpg'],
  ['Healthy', 'chickpea-bowl.jpg'], ['Sweets', 'chocolate-brownie.jpg'],
];
const emptyRestaurant = { name: '', address: '', isVeg: false, imageUrl: '' };
function CreateRestaurantDialog({ children, onClose }) {
  const dialogRef = useRef(null);
  useEffect(() => {
    const dialog = dialogRef.current;
    dialog.showModal();
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { if (dialog.open) dialog.close(); document.body.style.overflow = previousOverflow; };
  }, []);
  return <dialog ref={dialogRef} className="home-create-dialog" aria-labelledby="create-title" onCancel={(event) => { event.preventDefault(); onClose(); }} onClick={(event) => { if (event.target === event.currentTarget) onClose(); }}>{children}</dialog>;
}
export default function Home() {
  const dispatch = useDispatch();
  const { keyword } = useParams();
  const { loading, error, restaurants, showVegOnly, creating, createError } = useSelector((state) => state.restaurants);
  const { user } = useSelector((state) => state.user);
  const [sort, setSort] = useState('recommended');
  const [craving, setCraving] = useState('All cravings');
  const [showCreate, setShowCreate] = useState(false);
  const [newRestaurant, setNewRestaurant] = useState(emptyRestaurant);
  const [coordsInput, setCoordsInput] = useState('');
  useEffect(() => { dispatch(getRestaurants(keyword)); }, [dispatch, keyword]);
  const visibleRestaurants = restaurants.filter((restaurant) => (!showVegOnly || restaurant.isVeg) && (craving === 'All cravings' || restaurantCuisine(restaurant) === craving)).sort((a, b) => {
    if (sort === 'ratings') return Number(restaurantReviews(b).rating.toFixed(1)) - Number(restaurantReviews(a).rating.toFixed(1));
    if (sort === 'reviews') return restaurantReviews(b).count - restaurantReviews(a).count;
    return 0;
  });
  const submitCreate = async (event) => {
    event.preventDefault();
    const coordinates = coordsInput.split(',').map((part) => Number(part.trim()));
    const [longitude, latitude] = coordinates;
    if (coordinates.length !== 2 || !coordsInput.split(',').every((part) => part.trim()) || coordinates.some((value) => !Number.isFinite(value)) || longitude < -180 || longitude > 180 || latitude < -90 || latitude > 90) { window.alert('Enter valid longitude and latitude coordinates.'); return; }
    const result = await dispatch(createRestaurant({ name: newRestaurant.name, address: newRestaurant.address, isVeg: newRestaurant.isVeg, location: { type: 'Point', coordinates }, images: [{ public_id: 'default', url: newRestaurant.imageUrl }] }));
    if (createRestaurant.fulfilled.match(result)) { setShowCreate(false); setNewRestaurant(emptyRestaurant); setCoordsInput(''); }
  };
  return <div className="home-page">
    <section className="home-hero" aria-labelledby="home-title">
      <div className="home-hero-copy"><span className="home-kicker"><span aria-hidden="true" className="home-kicker-dot" /> GOOD FOOD. YOUR WAY.</span><h1 id="home-title">A little craving.<br />A <em>delicious</em> discovery.</h1><p>Your favourite comfort food, a fresh new find, or something picked just for you. Find your next great meal with Food Genie.</p><div className="home-hero-actions"><a className="home-primary-button" href="#restaurants">Explore restaurants <span aria-hidden="true">↘</span></a><Link className="home-genie-link" to="/genie"><img src="/images/genie-mark.svg" alt="" /> Ask Food Genie <span aria-hidden="true">↗</span></Link></div><div className="home-hero-footnote"><span>Real cravings.</span><span>Local favourites.</span><span>A smarter way to choose.</span></div></div>
      <div className="home-hero-art"><img className="home-hero-main-photo" src="/images/catalogue/chicken-biryani.jpg" alt="A generous serving of fragrant chicken biryani" /><img className="home-hero-side-photo" src="/images/catalogue/chickpea-bowl.jpg" alt="A fresh chickpea and vegetable bowl" /><div className="home-genie-note"><span className="home-note-icon" aria-hidden="true">✦</span><div><strong>Good taste meets AI.</strong><span>Picks for your taste & budget</span></div></div><span className="home-photo-caption">A world of flavour, one meal at a time.</span></div>
    </section>
    <section className="home-cravings" aria-label="Browse by craving"><div className="home-section-intro"><span className="home-kicker">FOLLOW YOUR APPETITE</span><h2>What sounds good?</h2></div><div className="home-craving-list">{cravings.map(([label, photo]) => <button key={label} type="button" className={`home-craving${craving === label ? ' active' : ''}`} aria-pressed={craving === label} onClick={() => setCraving(label)}><img src={`/images/catalogue/${photo}`} alt="" loading="lazy" /><span>{label}</span></button>)}</div></section>
    <section className="home-directory" id="restaurants" aria-labelledby="directory-title"><div className="home-directory-heading"><div><span className="home-kicker">THE RESTAURANT EDIT</span><h2 id="directory-title">{keyword ? `Results for “${keyword}”` : 'Find your next favourite.'}</h2><p>{loading ? 'Finding delicious possibilities…' : `${visibleRestaurants.length} ${visibleRestaurants.length === 1 ? 'restaurant' : 'restaurants'} to explore${showVegOnly ? ' · Pure vegetarian' : ''}`}</p></div>{user?.role === 'admin' && <button className="home-secondary-button" type="button" onClick={() => setShowCreate(true)}>+ Add Restaurant</button>}</div>
      <div className="home-directory-toolbar"><div className="home-filter-group"><button className={`home-filter${showVegOnly ? ' active' : ''}`} aria-pressed={showVegOnly} onClick={() => dispatch(toggleVegOnly())}><span className="home-veg-symbol" aria-hidden="true">●</span>{showVegOnly ? 'Show All' : 'Pure Veg'}</button><button className={`home-filter${sort === 'reviews' ? ' active' : ''}`} aria-pressed={sort === 'reviews'} onClick={() => setSort(sort === 'reviews' ? 'recommended' : 'reviews')}>Sort By Reviews</button><button className={`home-filter${sort === 'ratings' ? ' active' : ''}`} aria-pressed={sort === 'ratings'} onClick={() => setSort(sort === 'ratings' ? 'recommended' : 'ratings')}>Sort By ratings</button></div><span className="home-directory-hint">Made for your next meal</span></div>
      {loading ? <Loader /> : error ? <Message variant="danger">{error} <button className="btn btn-link" onClick={() => dispatch(getRestaurants(keyword))}>Try again</button></Message> : visibleRestaurants.length ? <div className="home-restaurant-grid">{visibleRestaurants.map((restaurant) => <Restaurant key={restaurant._id} restaurant={restaurant} />)}</div> : <div className="home-empty"><span className="home-kicker">A DIFFERENT CRAVING?</span><h3>No restaurants Found.</h3><p>Try another craving or clear your filters to see more places.</p><button className="home-primary-button" type="button" onClick={() => { setCraving('All cravings'); if (showVegOnly) dispatch(toggleVegOnly()); }}>Clear filters</button>{keyword && <Link to="/">Browse all restaurants</Link>}</div>}
      <p className="home-demo-disclosure">Some restaurants include clearly marked demo reviews. Generated examples are separate from customer feedback.</p>
    </section>
    <section className="home-genie-strip"><div><span className="home-kicker">LESS SCROLLING. MORE SAVOURING.</span><h2>Can't decide? Let Genie help.</h2><p>Tell us your craving, taste and budget. We'll find dishes that fit.</p></div><Link to="/genie" className="home-primary-button">Find my next meal <span aria-hidden="true">↗</span></Link></section>
    {showCreate && <CreateRestaurantDialog onClose={() => setShowCreate(false)}><h3 id="create-title">Create Restaurant</h3><form onSubmit={submitCreate}>{createError && <Message variant="danger">{createError}</Message>}{[['name', 'Name'], ['address', 'Address'], ['imageUrl', 'Image URL']].map(([name, label]) => <div className="form-group" key={name}><label htmlFor={`restaurant-${name}`}>{label}</label><input id={`restaurant-${name}`} className="form-control" type="text" name={name} value={newRestaurant[name]} onChange={(event) => setNewRestaurant({ ...newRestaurant, [name]: event.target.value })} required /></div>)}<div className="form-group"><label htmlFor="restaurant-coordinates">Coordinates (longitude, latitude)</label><input id="restaurant-coordinates" className="form-control" type="text" value={coordsInput} onChange={(event) => setCoordsInput(event.target.value)} placeholder="e.g. 77.59,12.97" required /></div><label className="home-create-checkbox"><input type="checkbox" checked={newRestaurant.isVeg} onChange={(event) => setNewRestaurant({ ...newRestaurant, isVeg: event.target.checked })} /> Pure Veg</label><div className="home-hero-actions"><button className="home-primary-button" type="submit" disabled={creating}>{creating ? 'Creating...' : 'Create'}</button><button className="home-secondary-button" type="button" onClick={() => setShowCreate(false)}>Cancel</button></div></form></CreateRestaurantDialog>}
  </div>;
}
