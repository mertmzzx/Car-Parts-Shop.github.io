import { useCallback, useMemo } from "react";

export default function PriceRangeSlider({
  min = 0,
  max = 1000,
  step = 1,
  valueMin,
  valueMax,
  onChange,
  onCommit,
}) {
  const safeMax = max > min ? max : min + 1;
  const span = safeMax - min;

  const rawMin = valueMin ?? min;
  const rawMax = valueMax ?? safeMax;
  const minVal = Math.max(min, Math.min(rawMin, rawMax, safeMax));
  const maxVal = Math.min(safeMax, Math.max(rawMin, rawMax, min));

  const left = useMemo(() => ((minVal - min) / span) * 100, [minVal, min, span]);
  const width = useMemo(() => ((maxVal - minVal) / span) * 100, [minVal, maxVal, span]);

  const commit = useCallback(() => {
    onCommit?.(minVal, maxVal);
  }, [minVal, maxVal, onCommit]);

  const handleMinChange = (e) => {
    const v = Number(e.target.value);
    onChange?.(Math.min(v, maxVal), maxVal);
  };

  const handleMaxChange = (e) => {
    const v = Number(e.target.value);
    onChange?.(minVal, Math.max(v, minVal));
  };

  return (
    <div className="price-range">
      <div className="pr-track">
        <div
          className="pr-highlight"
          style={{ left: `${left}%`, width: `${width}%` }}
        />
      </div>

      <input
        type="range"
        min={min}
        max={safeMax}
        step={step}
        value={minVal}
        onChange={handleMinChange}
        onMouseUp={commit}
        onTouchEnd={commit}
        onKeyUp={commit}
        onBlur={commit}
        aria-label="Minimum price"
        className="pr-input pr-input-min"
      />

      <input
        type="range"
        min={min}
        max={safeMax}
        step={step}
        value={maxVal}
        onChange={handleMaxChange}
        onMouseUp={commit}
        onTouchEnd={commit}
        onKeyUp={commit}
        onBlur={commit}
        aria-label="Maximum price"
        className="pr-input pr-input-max"
      />
    </div>
  );
}
