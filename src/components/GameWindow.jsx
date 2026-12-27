/** A framed panel with a centred title bar. */
export function GameWindow({ title, className = '', children }) {
  return (
    <section className={`win ${className}`}>
      <h2 className="win-title">{title}</h2>
      <div className="win-body">{children}</div>
    </section>
  );
}
