// Material Symbols 한 글자. 아이콘은 이걸로만 (이모지 X)
export default function Icon({ name, fill = false, className = '', size }) {
  return (
    <span
      className={`material-symbols-rounded ${className}`}
      style={{ ...(size ? { fontSize: size } : null), ...(fill ? { fontVariationSettings: '"FILL" 1' } : null) }}
      aria-hidden
    >
      {name}
    </span>
  );
}
