import { useId, type ComponentPropsWithRef } from "react";

interface InputProps extends ComponentPropsWithRef<"input"> {
  label: string;
  error?: string;
}

export function Input({ label, error, id, className = "", ...props }: InputProps) {
  // O register() do react-hook-form sempre passa `name`, mas um campo via
  // Controller pode não passar. Sem o useId, label e input ficam órfãos.
  const gerado = useId();
  const inputId = id ?? props.name ?? gerado;
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={inputId} className="text-sm font-medium text-tinta">
        {label}
      </label>
      <input
        id={inputId}
        aria-invalid={error ? true : undefined}
        className={`rounded-lg border bg-campo px-3 py-2 text-sm text-tinta transition-colors outline-none placeholder:text-neutro focus:border-realce focus:ring-2 focus:ring-realce/20 pointer-coarse:text-base ${
          error ? "border-erro" : "border-neutro/75"
        } ${className}`}
        {...props}
      />
      {error && (
        <p role="alert" className="text-xs text-erro">
          {error}
        </p>
      )}
    </div>
  );
}
