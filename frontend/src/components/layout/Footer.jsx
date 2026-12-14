import React from "react";

const Footer = () => {
  return (
    <>
      <footer>
        <p className="text-center">
          AI Food Genie · {new Date().getFullYear()}
          {" · "}<a href="/images/catalogue/credits.html">Photo credits</a>
        </p>
      </footer>
    </>
  );
};

export default Footer;
