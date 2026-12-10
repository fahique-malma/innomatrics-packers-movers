import React from "react";

const Button = ({ variant = "primary", size = "md", className = "", children, ...props }) => {
  const classes = [
    "b",
    variant === "orange" ? "o" : "",
    variant === "light" ? "l" : "",
    size === "sm" ? "s" : "",
    className,
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <button type="button" className={classes} {...props}>
      {children}
    </button>
  );
};

export default Button;
