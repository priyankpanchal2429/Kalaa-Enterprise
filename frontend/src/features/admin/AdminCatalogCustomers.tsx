import { useCallback, useEffect, useState } from 'react';
import { RiAddLine, RiBox3Line, RiGroupLine, RiUpload2Line, RiKey2Line, RiArchiveLine, RiCheckLine, RiCloseLine, RiComputerLine } from '@remixicon/react';
import { PRODUCT_UNITS, rupeesToPaise, type ProductUnit } from '@kalaa/shared';
import { apiRequest } from '../../lib/api';
import { useApp } from '../../contexts/AppContext';
import {
  Badge,
  Button,
  Card,
  EmptyState,
  Input,
  Money,
  PageLoader,
  Select,
  Sheet,
  Textarea,
  orderStatusTone,
} from '../../components/ui';

interface Category {
  _id: string;
  name: string;
  isActive: boolean;
}

interface Product {
  _id: string;
  name: string;
  sku: string;
  categoryId?: { _id: string; name: string } | string;
  description: string;
  brand: string;
  size: string;
  sellingPricePaise: number;
  wholesalePricePaise: number;
  unit: ProductUnit;
  stockQty: number;
  minOrderQty: number;
  isAvailable: boolean;
  isActive: boolean;
  images: Array<{ url: string; publicId: string }>;
}

export function AdminProductsPage() {
  const { liveTick, toast } = useApp();
  const [categories, setCategories] = useState<Category[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [catOpen, setCatOpen] = useState(false);
  const [catName, setCatName] = useState('');
  const [prodOpen, setProdOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const [form, setForm] = useState({
    name: '',
    categoryId: '',
    sku: '',
    brand: '',
    size: '',
    description: '',
    sellingRupees: '0',
    wholesaleRupees: '0',
    unit: 'Boxes' as ProductUnit,
    stockQty: '0',
    minOrderQty: '1',
    isAvailable: true,
    isActive: true,
  });

  const load = useCallback(async () => {
    try {
      const [cats, prods] = await Promise.all([
        apiRequest<Category[]>('/api/v1/catalog/categories?includeInactive=true'),
        apiRequest<Product[]>('/api/v1/catalog/products?includeInactive=true'),
      ]);
      setCategories(cats);
      setProducts(prods);
    } catch (err) {
      toast((err as Error).message, 'error');
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    load();
  }, [load, liveTick]);

  const openNewProduct = () => {
    setEditingId(null);
    setForm({
      name: '',
      categoryId: categories[0]?._id ?? '',
      sku: '',
      brand: '',
      size: '',
      description: '',
      sellingRupees: '0',
      wholesaleRupees: '0',
      unit: 'Boxes',
      stockQty: '0',
      minOrderQty: '1',
      isAvailable: true,
      isActive: true,
    });
    setProdOpen(true);
  };

  const openEditProduct = (p: Product) => {
    setEditingId(p._id);
    const catId = typeof p.categoryId === 'string' ? p.categoryId : p.categoryId?._id ?? '';
    setForm({
      name: p.name,
      categoryId: catId,
      sku: p.sku,
      brand: p.brand,
      size: p.size,
      description: p.description,
      sellingRupees: String(p.sellingPricePaise / 100),
      wholesaleRupees: String(p.wholesalePricePaise / 100),
      unit: p.unit,
      stockQty: String(p.stockQty),
      minOrderQty: String(p.minOrderQty),
      isAvailable: p.isAvailable,
      isActive: p.isActive,
    });
    setProdOpen(true);
  };

  const saveCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await apiRequest('/api/v1/catalog/categories', {
        method: 'POST',
        body: JSON.stringify({ name: catName }),
      });
      setCatName('');
      setCatOpen(false);
      toast('Category added', 'success');
      load();
    } catch (err) {
      toast((err as Error).message, 'error');
    } finally {
      setSaving(false);
    }
  };

  const saveProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = {
        name: form.name,
        categoryId: form.categoryId,
        sku: form.sku,
        brand: form.brand,
        size: form.size,
        description: form.description,
        sellingPricePaise: rupeesToPaise(Number(form.sellingRupees) || 0),
        wholesalePricePaise: rupeesToPaise(Number(form.wholesaleRupees) || 0),
        unit: form.unit,
        stockQty: Number(form.stockQty) || 0,
        minOrderQty: Math.max(1, Number(form.minOrderQty) || 1),
        isAvailable: form.isAvailable,
        isActive: form.isActive,
      };
      if (editingId) {
        await apiRequest(`/api/v1/catalog/products/${editingId}`, {
          method: 'PATCH',
          body: JSON.stringify(payload),
        });
        toast('Product updated', 'success');
      } else {
        await apiRequest('/api/v1/catalog/products', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
        toast('Product created', 'success');
      }
      setProdOpen(false);
      load();
    } catch (err) {
      toast((err as Error).message, 'error');
    } finally {
      setSaving(false);
    }
  };

  const uploadImages = async (productId: string, files: FileList | null) => {
    if (!files || files.length === 0) return;
    const fd = new FormData();
    Array.from(files).forEach((f) => fd.append('images', f));
    try {
      await apiRequest(`/api/v1/catalog/products/${productId}/images`, {
        method: 'POST',
        body: fd,
      });
      toast('Images uploaded', 'success');
      load();
    } catch (err) {
      toast((err as Error).message, 'error');
    }
  };

  const archiveProduct = async (id: string) => {
    try {
      await apiRequest(`/api/v1/catalog/products/${id}`, { method: 'DELETE' });
      toast('Product archived', 'info');
      load();
    } catch (err) {
      toast((err as Error).message, 'error');
    }
  };

  if (loading) return <PageLoader />;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-[24px] font-semibold tracking-[-0.01em]">Products ({products.length})</h1>
        <div className="flex gap-2">
          <Button variant="secondary" size="sm" onClick={() => setCatOpen(true)}>
            <RiAddLine className="h-4 w-4" /> Category
          </Button>
          <Button size="sm" onClick={openNewProduct}>
            <RiAddLine className="h-4 w-4" /> Product
          </Button>
        </div>
      </div>

      {products.length === 0 ? (
        <EmptyState
          icon={<RiBox3Line className="h-6 w-6" />}
          title="No products yet"
          description="Add a category and product to start building your catalogue."
        />
      ) : (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
          {products.map((p) => (
            <Card key={p._id} className="space-y-3">
              <div className="flex items-start justify-between gap-3">
                <div className="flex min-w-0 gap-3">
                  <div className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-2xl bg-[var(--fintech-surface-soft)]">
                    {p.images[0]?.url ? (
                      <img src={p.images[0].url} alt={p.name} className="h-full w-full object-cover" />
                    ) : (
                      <RiBox3Line className="h-6 w-6 text-text-secondary" />
                    )}
                  </div>
                  <div className="min-w-0">
                    <p className="truncate text-[15px] font-bold">{p.name}</p>
                    <p className="text-[12px] text-text-secondary">
                      SKU: {p.sku} · Stock: {p.stockQty} {p.unit}
                    </p>
                    <p className="mt-0.5 text-[14px] font-semibold">
                      <Money paise={p.wholesalePricePaise} />
                      <span className="text-[11px] font-normal text-text-secondary"> wholesale</span>
                    </p>
                  </div>
                </div>
                <Badge tone={p.isActive ? (p.isAvailable ? 'green' : 'orange') : 'red'}>
                  {!p.isActive ? 'Archived' : p.isAvailable ? 'Active' : 'Out'}
                </Badge>
              </div>
              <div className="flex flex-wrap gap-2">
                <Button size="sm" variant="secondary" onClick={() => openEditProduct(p)}>
                  Edit
                </Button>
                <label className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-full bg-[var(--fintech-surface-soft)] px-3.5 text-[13px] font-medium text-text-primary transition-opacity hover:opacity-85">
                  <RiUpload2Line className="h-3.5 w-3.5" /> Photo
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    multiple
                    className="hidden"
                    onChange={(e) => uploadImages(p._id, e.target.files)}
                  />
                </label>
                {p.isActive && (
                  <Button size="sm" variant="danger" onClick={() => archiveProduct(p._id)}>
                    <RiArchiveLine className="h-3.5 w-3.5" />
                  </Button>
                )}
              </div>
            </Card>
          ))}
        </div>
      )}

      <Sheet open={catOpen} onClose={() => setCatOpen(false)} title="Add Category">
        <form onSubmit={saveCategory} className="space-y-4">
          <Input
            label="Category Name"
            placeholder="e.g. Solvent Cement"
            value={catName}
            onChange={(e) => setCatName(e.target.value)}
            required
          />
          <Button type="submit" loading={saving} className="w-full">
            Save Category
          </Button>
        </form>
      </Sheet>

      <Sheet
        open={prodOpen}
        onClose={() => setProdOpen(false)}
        title={editingId ? 'Edit Product' : 'Add Product'}
      >
        <form onSubmit={saveProduct} className="space-y-3.5">
          <Input label="Product Name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required />
          <Select label="Category" value={form.categoryId} onChange={(e) => setForm({ ...form, categoryId: e.target.value })} required>
            <option value="">Select category</option>
            {categories.map((c) => (
              <option key={c._id} value={c._id}>{c.name}</option>
            ))}
          </Select>
          <div className="grid grid-cols-2 gap-3">
            <Input label="SKU / Code" value={form.sku} onChange={(e) => setForm({ ...form, sku: e.target.value })} required />
            <Select label="Unit" value={form.unit} onChange={(e) => setForm({ ...form, unit: e.target.value as ProductUnit })}>
              {PRODUCT_UNITS.map((u) => (
                <option key={u} value={u}>{u}</option>
              ))}
            </Select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Input label="Wholesale Price (₹)" type="number" step="0.01" min={0} value={form.wholesaleRupees} onChange={(e) => setForm({ ...form, wholesaleRupees: e.target.value })} required />
            <Input label="Selling Price (₹)" type="number" step="0.01" min={0} value={form.sellingRupees} onChange={(e) => setForm({ ...form, sellingRupees: e.target.value })} required />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Input label="Stock Qty" type="number" min={0} value={form.stockQty} onChange={(e) => setForm({ ...form, stockQty: e.target.value })} />
            <Input label="Min Order Qty" type="number" min={1} value={form.minOrderQty} onChange={(e) => setForm({ ...form, minOrderQty: e.target.value })} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Input label="Brand" value={form.brand} onChange={(e) => setForm({ ...form, brand: e.target.value })} />
            <Input label="Size" value={form.size} onChange={(e) => setForm({ ...form, size: e.target.value })} />
          </div>
          <Textarea label="Description" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
          <div className="flex gap-4 text-[14px]">
            <label className="flex items-center gap-2">
              <input type="checkbox" checked={form.isAvailable} onChange={(e) => setForm({ ...form, isAvailable: e.target.checked })} />
              Available
            </label>
            <label className="flex items-center gap-2">
              <input type="checkbox" checked={form.isActive} onChange={(e) => setForm({ ...form, isActive: e.target.checked })} />
              Active (visible)
            </label>
          </div>
          <Button type="submit" loading={saving} className="w-full" size="lg">
            {editingId ? 'Save Changes' : 'Create Product'}
          </Button>
        </form>
      </Sheet>
    </div>
  );
}

/* ─── Admin Customers Management ──────────────────────────────────────────── */

interface CustomerRow {
  _id: string;
  customerCode: string;
  name: string;
  companyName: string;
  mobile: string;
  status: string;
  isActive: boolean;
  cachedTotalBilledPaise: number;
  cachedTotalPaidPaise: number;
  cachedOutstandingPaise: number;
}

export function AdminCustomersPage() {
  const { liveTick, toast } = useApp();
  const [customers, setCustomers] = useState<CustomerRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState('');
  const [createOpen, setCreateOpen] = useState(false);
  const [resetTarget, setResetTarget] = useState<CustomerRow | null>(null);
  const [sessionsTarget, setSessionsTarget] = useState<CustomerRow | null>(null);
  const [customerSessions, setCustomerSessions] = useState<
    Array<{ sessionId: string; deviceLabel: string; lastActiveAt: string }>
  >([]);
  const [newPwd, setNewPwd] = useState('');
  const [saving, setSaving] = useState(false);
  const [newCust, setNewCust] = useState({ name: '', companyName: '', mobile: '', password: '', address: '', gstNumber: '' });

  const load = useCallback(async () => {
    try {
      const q = statusFilter ? `?status=${statusFilter}` : '';
      const list = await apiRequest<CustomerRow[]>(`/api/v1/customers${q}`);
      setCustomers(list);
    } catch (err) {
      toast((err as Error).message, 'error');
    } finally {
      setLoading(false);
    }
  }, [statusFilter, toast]);

  useEffect(() => {
    load();
  }, [load, liveTick]);

  const updateStatus = async (id: string, status: string) => {
    try {
      await apiRequest(`/api/v1/customers/${id}`, {
        method: 'PATCH',
        body: JSON.stringify({ status, isActive: status === 'APPROVED' }),
      });
      toast(`Customer ${status.toLowerCase()}`, 'success');
      load();
    } catch (err) {
      toast((err as Error).message, 'error');
    }
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await apiRequest('/api/v1/customers', {
        method: 'POST',
        body: JSON.stringify({ ...newCust, autoApprove: true }),
      });
      setCreateOpen(false);
      setNewCust({ name: '', companyName: '', mobile: '', password: '', address: '', gstNumber: '' });
      toast('Customer added & approved', 'success');
      load();
    } catch (err) {
      toast((err as Error).message, 'error');
    } finally {
      setSaving(false);
    }
  };

  const openSessions = async (c: CustomerRow) => {
    setSessionsTarget(c);
    try {
      const list = await apiRequest<Array<{ sessionId: string; deviceLabel: string; lastActiveAt: string }>>(
        `/api/v1/customers/${c._id}/sessions`,
      );
      setCustomerSessions(list);
    } catch (err) {
      toast((err as Error).message, 'error');
    }
  };

  const revokeCustomerSession = async (sessionId: string) => {
    if (!sessionsTarget) return;
    try {
      await apiRequest(
        `/api/v1/customers/${sessionsTarget._id}/sessions/${encodeURIComponent(sessionId)}`,
        { method: 'DELETE' },
      );
      toast('Customer session terminated', 'info');
      await openSessions(sessionsTarget);
    } catch (err) {
      toast((err as Error).message, 'error');
    }
  };

  const logoutCustomerAll = async () => {
    if (!sessionsTarget) return;
    try {
      await apiRequest(`/api/v1/customers/${sessionsTarget._id}/logout-all`, { method: 'POST' });
      toast('Customer signed out from all devices', 'info');
      setCustomerSessions([]);
    } catch (err) {
      toast((err as Error).message, 'error');
    }
  };

  const handleResetPwd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!resetTarget) return;
    setSaving(true);
    try {
      await apiRequest(`/api/v1/customers/${resetTarget._id}/reset-password`, {
        method: 'POST',
        body: JSON.stringify({ newPassword: newPwd }),
      });
      setResetTarget(null);
      setNewPwd('');
      toast('Password reset successfully', 'success');
    } catch (err) {
      toast((err as Error).message, 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <h1 className="text-[24px] font-semibold tracking-[-0.01em]">Customers</h1>
        <Button size="sm" onClick={() => setCreateOpen(true)}>
          <RiAddLine className="h-4 w-4" /> Add Customer
        </Button>
      </div>

      <div className="no-scrollbar flex gap-2 overflow-x-auto pb-1">
        {[
          { key: '', label: 'All' },
          { key: 'PENDING', label: 'Pending' },
          { key: 'APPROVED', label: 'Approved' },
          { key: 'REJECTED', label: 'Rejected' },
          { key: 'SUSPENDED', label: 'Suspended' },
        ].map((s) => (
          <button
            key={s.key}
            onClick={() => setStatusFilter(s.key)}
            className={`shrink-0 rounded-full px-4 py-2 text-[12px] font-medium transition-colors cursor-pointer ${
              statusFilter === s.key
                ? 'fintech-black-card text-white shadow-xs'
                : 'bg-[var(--fintech-surface)] text-text-secondary shadow-xs'
            }`}
          >
            {s.label}
          </button>
        ))}
      </div>

      {loading ? (
        <PageLoader />
      ) : customers.length === 0 ? (
        <EmptyState icon={<RiGroupLine className="h-6 w-6" />} title="No customers found" />
      ) : (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
          {customers.map((c) => {
            const statusLabel = c.status.charAt(0) + c.status.slice(1).toLowerCase();
            return (
              <Card key={c._id} className="space-y-3.5">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="truncate text-[15px] font-semibold text-text-primary">{c.companyName}</p>
                    <p className="mt-0.5 truncate text-[12.5px] text-text-secondary">
                      {c.name} · {c.mobile} · {c.customerCode}
                    </p>
                  </div>
                  <Badge tone={orderStatusTone(c.status)}>{statusLabel}</Badge>
                </div>
                <div className="grid grid-cols-3 gap-2 rounded-2xl bg-[var(--fintech-surface-soft)] p-3.5 text-[12px]">
                  <div>
                    <span className="text-text-secondary">Billed</span>
                    <p className="mt-0.5 font-semibold text-text-primary"><Money paise={c.cachedTotalBilledPaise} compact /></p>
                  </div>
                  <div>
                    <span className="text-text-secondary">Paid</span>
                    <p className="mt-0.5 font-semibold text-text-primary"><Money paise={c.cachedTotalPaidPaise} compact /></p>
                  </div>
                  <div className="text-right">
                    <span className="text-text-secondary">Due</span>
                    <p
                      className={`mt-0.5 font-semibold ${
                        c.cachedOutstandingPaise > 0 ? 'text-[#dc2626] dark:text-[#f87171]' : 'text-text-primary'
                      }`}
                    >
                      <Money paise={Math.max(0, c.cachedOutstandingPaise)} compact />
                    </p>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {c.status === 'PENDING' && (
                    <>
                      <Button size="sm" onClick={() => updateStatus(c._id, 'APPROVED')}>
                        <RiCheckLine className="h-3.5 w-3.5" /> Approve
                      </Button>
                      <Button size="sm" variant="danger" onClick={() => updateStatus(c._id, 'REJECTED')}>
                        <RiCloseLine className="h-3.5 w-3.5" /> Reject
                      </Button>
                    </>
                  )}
                  {c.status === 'APPROVED' && (
                    <Button size="sm" variant="danger" onClick={() => updateStatus(c._id, 'SUSPENDED')}>
                      Suspend
                    </Button>
                  )}
                  {c.status === 'SUSPENDED' && (
                    <Button size="sm" onClick={() => updateStatus(c._id, 'APPROVED')}>
                      Reactivate
                    </Button>
                  )}
                  <Button size="sm" variant="secondary" onClick={() => setResetTarget(c)}>
                    <RiKey2Line className="h-3.5 w-3.5" /> Reset
                  </Button>
                  <Button size="sm" variant="secondary" onClick={() => openSessions(c)}>
                    <RiComputerLine className="h-3.5 w-3.5" /> Sessions
                  </Button>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      <Sheet open={createOpen} onClose={() => setCreateOpen(false)} title="Add Customer">
        <form onSubmit={handleCreate} className="space-y-3">
          <Input label="Customer Name" value={newCust.name} onChange={(e) => setNewCust({ ...newCust, name: e.target.value })} required />
          <Input label="Company / Shop Name" value={newCust.companyName} onChange={(e) => setNewCust({ ...newCust, companyName: e.target.value })} required />
          <Input label="Mobile Number" value={newCust.mobile} onChange={(e) => setNewCust({ ...newCust, mobile: e.target.value })} required />
          <Input label="Initial Password" type="password" value={newCust.password} onChange={(e) => setNewCust({ ...newCust, password: e.target.value })} required />
          <Input label="Address" value={newCust.address} onChange={(e) => setNewCust({ ...newCust, address: e.target.value })} />
          <Input label="GST Number" value={newCust.gstNumber} onChange={(e) => setNewCust({ ...newCust, gstNumber: e.target.value })} />
          <Button type="submit" loading={saving} className="w-full">Create & Approve</Button>
        </form>
      </Sheet>

      <Sheet open={Boolean(resetTarget)} onClose={() => setResetTarget(null)} title={`Reset Password — ${resetTarget?.name}`}>
        <form onSubmit={handleResetPwd} className="space-y-3">
          <Input label="New Password (min 8 chars)" type="password" value={newPwd} onChange={(e) => setNewPwd(e.target.value)} required />
          <Button type="submit" loading={saving} className="w-full">Reset Password</Button>
        </form>
      </Sheet>

      <Sheet
        open={Boolean(sessionsTarget)}
        onClose={() => setSessionsTarget(null)}
        title={`Active Sessions — ${sessionsTarget?.companyName}`}
      >
        <div className="space-y-3">
          {customerSessions.length === 0 ? (
            <p className="py-4 text-center text-[14px] text-text-secondary">
              No active device sessions.
            </p>
          ) : (
            <div className="divide-y divide-separator-border rounded-xl bg-background-primary-default px-4">
              {customerSessions.map((s) => (
                <div key={s.sessionId} className="flex items-center justify-between gap-3 py-3">
                  <div>
                    <p className="text-[14px] font-medium">{s.deviceLabel}</p>
                    <p className="text-[12px] text-text-secondary tabular-nums">
                      Last active {new Date(s.lastActiveAt).toLocaleString('en-IN')}
                    </p>
                  </div>
                  <Button size="sm" variant="danger" onClick={() => revokeCustomerSession(s.sessionId)}>
                    Terminate
                  </Button>
                </div>
              ))}
            </div>
          )}
          {customerSessions.length > 0 && (
            <Button variant="danger" className="w-full" onClick={logoutCustomerAll}>
              Sign out customer from all devices
            </Button>
          )}
        </div>
      </Sheet>
    </div>
  );
}
