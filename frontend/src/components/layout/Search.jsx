import React, { useState } from "react";
import { useNavigate } from "react-router-dom";


const Search = () => {
  const [keyword, setKeyword] = useState("");
  const navigate = useNavigate();

  const searchHandler = (e) => {
    e.preventDefault();

    if (keyword.trim()) {
      navigate(`/eats/stores/search/${encodeURIComponent(keyword.trim())}`);
    } else {
      navigate("/");
    }
  };

  return (
    <form onSubmit={searchHandler}>
      <div className="input-group">
        <input
          type="text"
          id="search_field"
          className="form-control"
          placeholder="Search restaurants..."
          aria-label="Search restaurants"
          onChange={(e) => setKeyword(e.target.value)}
        />

        <div className="input-group-append">
          <button id="search_btn" className="btn" aria-label="Search">
            Search
          </button>
        </div>
      </div>
    </form>
  );
};

export default Search;
