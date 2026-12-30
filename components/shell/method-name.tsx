/** GET, POST and so on. Solid for calls that change something. */
export function MethodName({ method }: { method: string }) {
  return (
    <span className="method" data-method={method.toUpperCase()}>
      {method.toUpperCase()}
    </span>
  );
}
