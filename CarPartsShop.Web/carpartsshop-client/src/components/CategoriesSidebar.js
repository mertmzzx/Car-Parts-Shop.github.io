import { useMemo, useState } from "react";
import { Card, Button, Collapse, ListGroup, Form } from "react-bootstrap";
import { BsFunnel, BsChevronDown, BsChevronUp } from "react-icons/bs";

export default function CategoriesSidebar({
  categories = [],
  selectedCategoryId = null,
  onSelect,
}) {
  const [open, setOpen] = useState(false);
  const [catQuery, setCatQuery] = useState("");

  const sorted = useMemo(() => {
    const q = catQuery.trim().toLowerCase();
    return [...categories]
      .filter((c) => !q || (c?.name || "").toLowerCase().includes(q))
      .sort((a, b) => (a?.name || "").localeCompare(b?.name || ""));
  }, [categories, catQuery]);

  const hasSelection =
    selectedCategoryId !== null && selectedCategoryId !== undefined;

  const selectedName = useMemo(
    () => categories.find((c) => c.id === selectedCategoryId)?.name || null,
    [categories, selectedCategoryId]
  );

  return (
    <div className="sidebar-sticky-wrap">
      <Card className="sidebar-card">
        <Card.Header className="d-flex align-items-center justify-content-between gap-2">
          <div className="d-flex align-items-center gap-2 min-w-0">
            <BsFunnel className="text-primary flex-shrink-0" size={15} />
            <span className="fw-bold small text-uppercase" style={{ letterSpacing: "0.05em" }}>
              Categories
            </span>
            {selectedName && (
              <span className="badge bg-primary-subtle text-primary d-md-none text-truncate">
                {selectedName}
              </span>
            )}
          </div>

          <Button
            size="sm"
            variant="outline-primary"
            className="d-md-none d-inline-flex align-items-center gap-1 py-1 px-2"
            onClick={() => setOpen((v) => !v)}
            aria-expanded={open}
            aria-controls="categories-collapse"
          >
            {open ? (
              <>
                Hide <BsChevronUp size={12} />
              </>
            ) : (
              <>
                Browse <BsChevronDown size={12} />
              </>
            )}
          </Button>
        </Card.Header>

        <Collapse in={open} dimension="height">
          <div id="categories-collapse" className="sidebar-collapse-desktop">
            <Card.Body className="p-2">
              {categories.length > 6 && (
                <Form.Control
                  size="sm"
                  type="search"
                  placeholder="Filter categories…"
                  value={catQuery}
                  onChange={(e) => setCatQuery(e.target.value)}
                  className="mb-2"
                  aria-label="Filter categories"
                />
              )}

              <ListGroup variant="flush" className="sidebar-list">
                <ListGroup.Item
                  action
                  active={!hasSelection}
                  onClick={() => {
                    onSelect?.(null);
                    setOpen(false);
                  }}
                  className="sidebar-cat-item d-flex justify-content-between align-items-center"
                >
                  <span className="text-truncate">All Categories</span>
                </ListGroup.Item>

                {sorted.map((c) => (
                  <ListGroup.Item
                    key={c.id ?? c.name}
                    action
                    active={selectedCategoryId === c.id}
                    onClick={() => {
                      onSelect?.(c.id);
                      setOpen(false);
                    }}
                    className="sidebar-cat-item d-flex justify-content-between align-items-center gap-2"
                    title={c.name}
                  >
                    <span className="text-truncate">{c.name || "Unnamed"}</span>
                    {typeof c.count === "number" && c.count > 0 && (
                      <span className="cat-count">{c.count}</span>
                    )}
                  </ListGroup.Item>
                ))}

                {sorted.length === 0 && (
                  <div className="text-muted small text-center py-3">
                    No matching categories
                  </div>
                )}
              </ListGroup>
            </Card.Body>
          </div>
        </Collapse>
      </Card>
    </div>
  );
}
