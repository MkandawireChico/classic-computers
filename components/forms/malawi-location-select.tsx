"use client";

import type { SelectHTMLAttributes } from "react";
import { MALAWI_DISTRICTS_AND_CITIES } from "@/lib/locations/malawi";

type Props = Omit<SelectHTMLAttributes<HTMLSelectElement>, "children"> & {
  placeholder?: string;
};

export function MalawiLocationSelect({
  placeholder = "Select district or city",
  className = "cc-form-control",
  ...props
}: Props) {
  return (
    <select className={className} {...props}>
      <option value="">{placeholder}</option>
      {MALAWI_DISTRICTS_AND_CITIES.map((location) => (
        <option key={location} value={location}>{location}</option>
      ))}
    </select>
  );
}
