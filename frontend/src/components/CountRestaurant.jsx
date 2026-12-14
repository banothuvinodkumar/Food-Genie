import React from "react";
import { useSelector } from "react-redux";
import "./css/count.css";

const CountRestaurant = () => {
  const { restaurants, showVegOnly, loading, error } =
    useSelector((state) => state.restaurants);
  const count = showVegOnly
    ? restaurants.filter((restaurant) => restaurant.isVeg).length
    : restaurants.length;

  return (
    <div>
      {loading ? (
        <p> Loading restaurant count...</p>
      ) : error ? (
        <p>Error: {error}</p>
      ) : (
        <p className="NumOfRestro">
          {count}
          <span className="Restro">
            {count === 1 ? " restaurant" : " restaurants"}
          </span>
        </p>
      )}
      <hr></hr>
    </div>
  );
};

export default CountRestaurant;
