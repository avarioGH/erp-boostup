"use client";

import React from "react";
import { Badge } from "@/components/ui/badge";
import { TimberUnit } from "@/lib/timber-unit";
import { Ruler } from "lucide-react";

interface TimberUnitSelectorProps {
  unit: TimberUnit;
  onChange: (newUnit: TimberUnit) => void;
  className?: string;
  size?: "sm" | "default";
}

export function TimberUnitSelector({
  unit,
  onChange,
  className = "",
  size = "sm",
}: TimberUnitSelectorProps) {
  const units: { label: string; value: TimberUnit; desc: string }[] = [
    { label: "mm", value: "mm", desc: "Millimeter" },
    { label: "cm", value: "cm", desc: "Centimeter (Standar)" },
    { label: "m", value: "m", desc: "Meter" },
  ];

  return (
    <div className={`inline-flex items-center gap-1.5 p-1 bg-muted/60 border rounded-lg ${className}`}>
      <div className="flex items-center gap-1 px-1.5 text-xs text-muted-foreground font-medium">
        <Ruler className="w-3.5 h-3.5 text-primary" />
        <span>Satuan:</span>
      </div>
      <div className="flex items-center gap-1">
        {units.map((u) => {
          const isActive = unit === u.value;
          return (
            <button
              key={u.value}
              type="button"
              onClick={() => onChange(u.value)}
              title={u.desc}
              className={`px-2.5 py-0.5 rounded text-xs font-semibold transition-all ${
                isActive
                  ? "bg-primary text-primary-foreground shadow-sm"
                  : "bg-transparent text-muted-foreground hover:bg-muted hover:text-foreground"
              }`}
            >
              {u.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}
