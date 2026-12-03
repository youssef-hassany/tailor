export function AiHighlight({ text }: { text: string }) {
  const index = text.toLowerCase().indexOf("ai");
  if (index === -1) return <>{text}</>;

  return (
    <>
      {text.slice(0, index)}
      <span className="text-brand">{text.slice(index, index + 2)}</span>
      {text.slice(index + 2)}
    </>
  );
}
