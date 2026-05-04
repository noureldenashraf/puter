import * as React from "react";
import { Check } from "lucide-react";

import { cn } from "@/lib/utils";

interface CheckboxProps
  extends Omit<React.InputHTMLAttributes<HTMLInputElement>, "type"> {
  checked?: boolean;
}

const Checkbox = React.forwardRef<HTMLInputElement, CheckboxProps>(
  ({ className, checked = false, ...props }, ref) => {
    return (
      <label className="relative inline-flex h-5 w-5 cursor-pointer items-center justify-center">
        <input
          ref={ref}
          type="checkbox"
          checked={checked}
          className="peer sr-only"
          {...props}
        />
        <span
          className={cn(
            "h-5 w-5 rounded-md border border-zinc-300 bg-white transition-colors peer-checked:border-blue-600 peer-checked:bg-blue-600",
            className,
          )}
        />
        <Check className="pointer-events-none absolute h-3.5 w-3.5 text-white opacity-0 transition-opacity peer-checked:opacity-100" />
      </label>
    );
  },
);

Checkbox.displayName = "Checkbox";

export { Checkbox };
