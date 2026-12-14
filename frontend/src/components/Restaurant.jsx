import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { useDispatch, useSelector } from "react-redux";
import { deleteRestaurant } from "../redux/actions/restaurantAction";
import { restaurantReviews, restaurantCuisine } from "../utils/restaurantReviews";

function ReviewsDialog({ restaurant, feedback, onClose, triggerRef }) {
  const dialogRef = useRef(null);
  useEffect(() => {
    const dialog = dialogRef.current;
    const trigger = triggerRef.current;
    dialog.showModal();
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      if (dialog.open) dialog.close();
      document.body.style.overflow = previousOverflow;
      trigger?.focus({ preventScroll: true });
    };
  }, [triggerRef]);
  return <dialog ref={dialogRef} className="restaurant-reviews-dialog" aria-labelledby={`reviews-${restaurant._id}`} onCancel={(event) => { event.preventDefault(); onClose(); }} onClick={(event) => { if (event.target === event.currentTarget) onClose(); }}>
    <div className="review-dialog-heading"><div><span className="home-kicker">{feedback.isDemo ? 'Demo reviews' : 'Customer feedback'}</span><h2 id={`reviews-${restaurant._id}`}>{restaurant.name}</h2></div><button type="button" className="review-close" aria-label="Close reviews" onClick={onClose}>×</button></div>
    <div className="review-dialog-rating"><strong>★ {feedback.rating.toFixed(1)}</strong><span>{feedback.count} {feedback.isDemo ? 'demo reviews' : 'reviews'}</span></div>
    {feedback.isDemo && <p className="demo-review-notice">Generated examples for this project demo. These are not customer reviews.</p>}
    {!feedback.isDemo && restaurant.reviewSummaryBullets?.length > 0 && <section className="review-ai-summary"><h3>AI review summary</h3><ul>{restaurant.reviewSummaryBullets.map((point, index) => <li key={index}>{point}</li>)}</ul></section>}
    <ul className="restaurant-review-list">{feedback.reviews.map((review, index) => <li key={review._id || index}><div className="review-person"><span className="review-avatar" aria-hidden="true">{review.name?.slice(0, 1) || 'G'}</span><strong>{review.name || 'Guest'}</strong><span className="review-score">★ {Number(review.rating).toFixed(1)}</span></div><p>{review.Comment || review.comment}</p></li>)}</ul>
    {!feedback.reviews.length && <p>Individual review comments are not available.</p>}
  </dialog>;
}

export default function Restaurant({ restaurant }) {
  const dispatch = useDispatch();
  const [showReviews, setShowReviews] = useState(false);
  const reviewTriggerRef = useRef(null);
  const { isAuthenticated, user } = useSelector((state) => state.user || {});
  const feedback = restaurantReviews(restaurant);
  const menuUrl = `/eats/stores/${restaurant._id}/menus`;
  const handleDelete = async () => {
    if (!window.confirm("Delete this restaurant?")) return;
    const result = await dispatch(deleteRestaurant(restaurant._id));
    if (deleteRestaurant.rejected.match(result)) window.alert(result.payload || "Unable to delete");
  };
  return <article className="restaurant-card" data-rating={feedback.rating.toFixed(1)} data-review-count={feedback.count}>
    <Link className="restaurant-photo-link" to={menuUrl} tabIndex={-1} aria-hidden="true"><img className="restaurant-image" src={restaurant.images?.[0]?.url || '/images/menu-food.png'} alt={restaurant.name} loading="lazy" onError={(event) => { event.currentTarget.onerror = null; event.currentTarget.src = '/images/menu-food.png'; }} /></Link>
    <div className="restaurant-photo-labels"><span className={restaurant.isVeg ? 'diet-badge is-veg' : 'diet-badge'}><i aria-hidden="true" />{restaurant.isVeg ? 'Pure vegetarian' : 'Veg & non-veg'}</span>{restaurant.sampleMenu && <span className="sample-badge">Sample menu</span>}</div>
    <div className="restaurant-info">
      <div className="restaurant-category-row"><span>{restaurantCuisine(restaurant)}</span><span className={feedback.isDemo ? 'restaurant-rating is-demo' : 'restaurant-rating'} aria-label={`${feedback.rating.toFixed(1)} out of 5${feedback.isDemo ? ', demo rating' : ''}`}>★ {feedback.rating.toFixed(1)}</span></div>
      <h4><Link to={menuUrl}>{restaurant.name}</Link></h4>
      <p className="rest_address" title={restaurant.address}>{restaurant.address}</p>
      <p className="restaurant-review-count">{feedback.count} {feedback.isDemo ? 'demo reviews' : 'reviews'}{feedback.isDemo && <span> · Demo rating</span>}</p>
      <div className="restaurant-card-actions"><Link className="restaurant-menu-link" to={menuUrl}>View menu <span aria-hidden="true">↗</span></Link><button ref={reviewTriggerRef} type="button" className="restaurant-review-link" onClick={() => setShowReviews(true)}>Read reviews</button></div>
      {isAuthenticated && user?.role === 'admin' && <div className="restaurant-admin-actions"><Link to={`/admin/restaurants/${restaurant._id}/edit`}>Edit</Link><Link to={`/admin/inventory?restaurant=${restaurant._id}`}>Stock</Link><Link to={`/admin/orders?restaurant=${restaurant._id}`}>Orders</Link><button className="restaurant-delete" type="button" onClick={handleDelete}>Delete</button></div>}
    </div>
    {showReviews && <ReviewsDialog restaurant={restaurant} feedback={feedback} triggerRef={reviewTriggerRef} onClose={() => setShowReviews(false)} />}
  </article>;
}
