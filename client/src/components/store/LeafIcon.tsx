import React from "react";

interface LeafIconProps {
  className?: string;
  size?: number;
  color?: string;
}

export function LeafIcon({ className = "", size = 20, color = "currentColor" }: LeafIconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <path
        d="M20.5 3.5C20.5 3.5 13 4 8 9C3 14 3.5 20.5 3.5 20.5C3.5 20.5 10 21 15 16C20 11 20.5 3.5 20.5 3.5Z"
        fill={color}
        fillOpacity="0.18"
      />
      <path
        d="M20.5 3.5C20.5 3.5 13 4 8 9C3 14 3.5 20.5 3.5 20.5C3.5 20.5 10 21 15 16C20 11 20.5 3.5 20.5 3.5Z"
        stroke={color}
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M3.5 20.5C8 16 13 11 20.5 3.5"
        stroke={color}
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M10 14L8 16"
        stroke={color}
        strokeWidth="1.75"
        strokeLinecap="round"
      />
      <path
        d="M14 10L16 8"
        stroke={color}
        strokeWidth="1.75"
        strokeLinecap="round"
      />
    </svg>
  );
}
