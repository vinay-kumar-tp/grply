"use client";

import { useState } from "react";
import { ToggleChip } from "@/components/ui/chip";

const options = ["Maths tutoring", "Cooking", "Graphic design", "Electrical work", "Yoga", "Photography"];

/** Live specimen of the picker used in onboarding ("What can you help with?"). */
export function ChipPickerDemo() {
  const [selected, setSelected] = useState<string[]>(["Maths tutoring"]);

  return (
    <div className="flex flex-wrap gap-2" role="group" aria-label="What can you help neighbours with?">
      {options.map((option) => {
        const isSelected = selected.includes(option);
        return (
          <ToggleChip
            key={option}
            selected={isSelected}
            onClick={() =>
              setSelected((current) =>
                isSelected ? current.filter((item) => item !== option) : [...current, option],
              )
            }
          >
            {option}
          </ToggleChip>
        );
      })}
    </div>
  );
}
