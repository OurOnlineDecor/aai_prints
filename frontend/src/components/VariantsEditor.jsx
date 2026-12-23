/**
 * Shared Variants Editor table used by both Retail Products and Customization Products.
 */
export default function VariantsEditor({
  hasVariants,
  onToggle,
  variants = [],
  onAdd,
  onUpdate,
  onRemove,
  pricePlaceholder = '1499',
  toggleLabel = 'This product has multiple sizes, framing options, or finishes (Variants)',
  hint = 'Configure dimensions, materials, and specific prices for customer selection.',
}) {
  return (
    <div className="form-section-box">
      <div className="variant-toggle-row">
        <label className="checkbox-label">
          <input
            type="checkbox"
            checked={Boolean(hasVariants)}
            onChange={(e) => onToggle(e.target.checked)}
          />
          <strong style={{ fontSize: '15px' }}>{toggleLabel}</strong>
        </label>
      </div>

      {hasVariants && (
        <div className="variants-editor-wrap">
          <p className="field-hint" style={{ marginBottom: '14px' }}>
            {hint}
          </p>

          <div className="variants-table-wrap">
            <table className="variants-table">
              <thead>
                <tr>
                  <th style={{ width: '32%' }}>Variant Name *</th>
                  <th style={{ width: '18%' }}>Size</th>
                  <th style={{ width: '18%' }}>Material</th>
                  <th style={{ width: '16%' }}>Price (₹) *</th>
                  <th style={{ width: '12%' }}>Stock</th>
                  <th style={{ width: '4%' }}></th>
                </tr>
              </thead>
              <tbody>
                {variants.map((v, i) => (
                  <tr key={i}>
                    <td>
                      <input
                        type="text"
                        className="form-input table-input"
                        placeholder="e.g. 18x24 inches / Teak Frame"
                        value={v.name}
                        onChange={(e) => onUpdate(i, 'name', e.target.value)}
                        required
                      />
                    </td>
                    <td>
                      <input
                        type="text"
                        className="form-input table-input"
                        placeholder="18x24 in"
                        value={v.size || ''}
                        onChange={(e) => onUpdate(i, 'size', e.target.value)}
                      />
                    </td>
                    <td>
                      <input
                        type="text"
                        className="form-input table-input"
                        placeholder="Teak Wood"
                        value={v.material || ''}
                        onChange={(e) => onUpdate(i, 'material', e.target.value)}
                      />
                    </td>
                    <td>
                      <input
                        type="number"
                        className="form-input table-input"
                        placeholder={pricePlaceholder || '1499'}
                        value={v.price}
                        onChange={(e) => onUpdate(i, 'price', e.target.value)}
                        required
                      />
                    </td>
                    <td>
                      <input
                        type="number"
                        className="form-input table-input"
                        placeholder="10"
                        value={v.stock}
                        onChange={(e) => onUpdate(i, 'stock', e.target.value)}
                      />
                    </td>
                    <td style={{ textAlign: 'center' }}>
                      <button
                        type="button"
                        className="variant-del-btn"
                        onClick={() => onRemove(i)}
                        title="Delete variant"
                      >
                        ✕
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <button
            type="button"
            className="admin-btn-secondary"
            style={{ marginTop: '14px' }}
            onClick={onAdd}
          >
            + Add Another Variant
          </button>
        </div>
      )}
    </div>
  );
}
