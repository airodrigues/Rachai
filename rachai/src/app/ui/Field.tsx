import { useId, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes } from "react";
import { formatPhoneInput } from "../../shared/phone";

type Base = { rotulo: string; ajuda?: ReactNode; erro?: string | null };

export function Field({ rotulo, ajuda, erro, ...rest }: Base & InputHTMLAttributes<HTMLInputElement>) {
  const id = useId();
  const descId = `${id}-desc`;
  return (
    <div className={erro ? "campo campo--erro" : "campo"}>
      <label className="campo__rotulo" htmlFor={id}>
        {rotulo}
      </label>
      <input
        id={id}
        className="campo__entrada"
        aria-invalid={erro ? true : undefined}
        aria-describedby={erro || ajuda ? descId : undefined}
        {...rest}
      />
      {erro ? (
        <span id={descId} className="campo__erro" role="alert">
          {erro}
        </span>
      ) : ajuda ? (
        <span id={descId} className="campo__ajuda">
          {ajuda}
        </span>
      ) : null}
    </div>
  );
}

/** Campo de celular: formata enquanto a pessoa digita; quem valida de verdade é `normalizePhone`. */
export function PhoneField({
  valor,
  aoMudar,
  ...rest
}: Base & { valor: string; aoMudar: (v: string) => void } & Omit<
    InputHTMLAttributes<HTMLInputElement>,
    "value" | "onChange" | "type"
  >) {
  return (
    <Field
      type="tel"
      inputMode="tel"
      autoComplete="tel"
      placeholder="(11) 98765-4321"
      value={valor}
      onChange={(e) => aoMudar(formatPhoneInput(e.target.value))}
      {...rest}
    />
  );
}

export function SelectField({
  rotulo,
  ajuda,
  erro,
  children,
  ...rest
}: Base & SelectHTMLAttributes<HTMLSelectElement>) {
  const id = useId();
  return (
    <div className={erro ? "campo campo--erro" : "campo"}>
      <label className="campo__rotulo" htmlFor={id}>
        {rotulo}
      </label>
      <select id={id} className="campo__entrada" {...rest}>
        {children}
      </select>
      {erro ? <span className="campo__erro">{erro}</span> : ajuda ? <span className="campo__ajuda">{ajuda}</span> : null}
    </div>
  );
}
