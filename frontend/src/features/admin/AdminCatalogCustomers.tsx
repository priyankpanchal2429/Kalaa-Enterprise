import { useEffect, useState } from 'react';
import {
  RiAddLine,
  RiArchiveLine,
  RiArrowRightSLine,
  RiBox3Line,
  RiCheckLine,
  RiCloseLine,
  RiComputerLine,
  RiDeleteBinLine,
  RiFileList3Line,
  RiGroupLine,
  RiKey2Line,
  RiMore2Fill,
  RiQrCodeLine,
  RiUpload2Line,
} from '@remixicon/react';
import { PRODUCT_UNITS, calculateRatioPercent, rupeesToPaise, type ProductUnit } from '@kalaa/shared';
import { useCachedQuery } from '@/hooks/use-cached-query';
import { DesktopToolbar } from '@/components/DesktopToolbar';
import { CustomerQrShareCard } from '@/components/AppInstallCard';
import { SendLedgerSheet } from '@/components/SendLedgerSheet';
import { CollectionDonut, PipelineStageBar } from '@/components/VisualAids';
import { apiRequest } from '../../lib/api';
import { useApp } from '../../contexts/AppContext';
import {
  Button,
  Card,
  DesktopPageHeader,
  EmptyState,
  Input,
  Money,
  OdometerText,
  PageHeading,
  PageLoader,
  Select,
  Sheet,
  StatusDot,
  StepProgress,
  Textarea,
  ToggleSwitch,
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

function QueuedImagePreview({
  file,
  onRemove,
}: {
  file: File;
  onRemove: () => void;
}) {
  const [src, setSrc] = useState('');

  useEffect(() => {
    const url = URL.createObjectURL(file);
    setSrc(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  return (
    <div className="relative h-16 w-16 shrink-0 overflow-hidden rounded-xl border border-border-default bg-[var(--fintech-surface-soft)]">
      {src && <img src={src} alt={file.name} className="h-full w-full object-cover" />}
      <button
        type="button"
        onClick={onRemove}
        aria-label={`Remove ${file.name}`}
        className="absolute right-1 top-1 flex h-5 w-5 items-center justify-center rounded-full bg-black/70 text-white cursor-pointer"
      >
        <RiCloseLine className="h-3 w-3" />
      </button>
    </div>
  );
}

export function AdminProductsPage() {
  const { liveTick, toast } = useApp();
  const [catOpen, setCatOpen] = useState(false);
  const [catName, setCatName] = useState('');
  const [catError, setCatError] = useState('');
  const [catFilter, setCatFilter] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [viewMode, setViewMode] = useState<'grid' | 'table'>('grid');
  const [prodOpen, setProdOpen] = useState(false);
  const [prodStep, setProdStep] = useState(0);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingImages, setEditingImages] = useState<Array<{ url: string; publicId: string }>>([]);
  const [queuedFiles, setQueuedFiles] = useState<File[]>([]);
  const [inlineCatOpen, setInlineCatOpen] = useState(false);
  const [inlineCatName, setInlineCatName] = useState('');
  const [creatingCat, setCreatingCat] = useState(false);
  const [formError, setFormError] = useState('');
  const [uploadingId, setUploadingId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const [form, setForm] = useState({
    name: '',
    categoryId: '',
    sku: '',
    brand: '',
    size: '',
    description: '',
    sellingRupees: '',
    wholesaleRupees: '',
    unit: 'Boxes' as ProductUnit,
    stockQty: '0',
    minOrderQty: '1',
    isAvailable: true,
    isActive: true,
  });

  const {
    data: catalogData,
    loading,
    refetch: load,
  } = useCachedQuery<[Category[], Product[]]>(
    'admin:products',
    () =>
      Promise.all([
        apiRequest<Category[]>('/api/v1/catalog/categories?includeInactive=true'),
        apiRequest<Product[]>('/api/v1/catalog/products?includeInactive=true'),
      ]),
    {
      refreshToken: liveTick,
      onError: (err) => toast(err.message, 'error'),
    },
  );
  const categories = catalogData?.[0] ?? [];
  const products = catalogData?.[1] ?? [];

  const openNewProduct = () => {
    setEditingId(null);
    setProdStep(0);
    setEditingImages([]);
    setQueuedFiles([]);
    setFormError('');
    setInlineCatOpen(categories.length === 0);
    setInlineCatName('');
    setForm({
      name: '',
      categoryId: categories[0]?._id ?? '',
      sku: '',
      brand: '',
      size: '',
      description: '',
      sellingRupees: '',
      wholesaleRupees: '',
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
    setProdStep(0);
    setEditingImages(p.images ?? []);
    setQueuedFiles([]);
    setFormError('');
    setInlineCatOpen(false);
    setInlineCatName('');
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
    const trimmed = catName.trim();
    if (trimmed.length < 2) {
      setCatError('Category name must be at least 2 characters');
      return;
    }
    setCatError('');
    setSaving(true);
    try {
      await apiRequest('/api/v1/catalog/categories', {
        method: 'POST',
        body: JSON.stringify({ name: trimmed }),
      });
      setCatName('');
      setCatOpen(false);
      toast('Category added', 'success');
      await load();
    } catch (err) {
      setCatError((err as Error).message);
    } finally {
      setSaving(false);
    }
  };

  const createInlineCategory = async () => {
    const trimmed = inlineCatName.trim();
    if (trimmed.length < 2) {
      setFormError('New category name must be at least 2 characters');
      return;
    }
    setFormError('');
    setCreatingCat(true);
    try {
      const created = await apiRequest<Category>('/api/v1/catalog/categories', {
        method: 'POST',
        body: JSON.stringify({ name: trimmed }),
      });
      setInlineCatName('');
      setInlineCatOpen(false);
      setForm((prev) => ({ ...prev, categoryId: created._id }));
      toast('Category added', 'success');
      await load();
    } catch (err) {
      setFormError((err as Error).message);
    } finally {
      setCreatingCat(false);
    }
  };

  const uploadImages = async (
    productId: string,
    files: FileList | File[] | null,
    syncEditing = false,
  ) => {
    const fileArray = files ? Array.from(files) : [];
    if (fileArray.length === 0) return;
    setUploadingId(productId);
    const fd = new FormData();
    fileArray.forEach((f) => fd.append('images', f));
    try {
      const updatedImages = await apiRequest<Array<{ url: string; publicId: string }>>(
        `/api/v1/catalog/products/${productId}/images`,
        {
          method: 'POST',
          body: fd,
        },
      );
      if (syncEditing) setEditingImages(updatedImages);
      toast('Images uploaded', 'success');
      await load();
    } catch (err) {
      const msg = (err as Error).message;
      if (syncEditing) setFormError(msg);
      toast(msg, 'error');
    } finally {
      setUploadingId(null);
    }
  };

  const removeProductImage = async (productId: string, publicId: string) => {
    setUploadingId(productId);
    try {
      const updatedImages = await apiRequest<Array<{ url: string; publicId: string }>>(
        `/api/v1/catalog/products/${productId}/images/${encodeURIComponent(publicId)}`,
        { method: 'DELETE' },
      );
      setEditingImages(updatedImages);
      toast('Image removed', 'info');
      await load();
    } catch (err) {
      toast((err as Error).message, 'error');
    } finally {
      setUploadingId(null);
    }
  };

  const handleProductNext = () => {
    setFormError('');
    if (prodStep === 0) {
      if (form.name.trim().length < 2) {
        setFormError('Product name must be at least 2 characters');
        return;
      }
      if (!form.categoryId) {
        setFormError('Select or create a category first');
        return;
      }
      if (form.sku.trim().length < 2) {
        setFormError('SKU / Code must be at least 2 characters');
        return;
      }
      setProdStep(1);
      return;
    }
    if (prodStep === 1) {
      const wholesaleVal = Number(form.wholesaleRupees || 0);
      const sellingVal = Number(form.sellingRupees || 0);
      if (
        !Number.isFinite(wholesaleVal) ||
        wholesaleVal < 0 ||
        !Number.isFinite(sellingVal) ||
        sellingVal < 0
      ) {
        setFormError('Enter valid non-negative prices');
        return;
      }
      setProdStep(2);
    }
  };

  const saveProduct = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (saving) return;
    setFormError('');

    const trimmedName = form.name.trim();
    const trimmedSku = form.sku.trim();
    if (trimmedName.length < 2) {
      setProdStep(0);
      setFormError('Product name must be at least 2 characters');
      return;
    }
    if (!form.categoryId) {
      setProdStep(0);
      setFormError('Select or create a category first');
      return;
    }
    if (trimmedSku.length < 2) {
      setProdStep(0);
      setFormError('SKU / Code must be at least 2 characters');
      return;
    }
    const wholesaleVal = Number(form.wholesaleRupees || 0);
    const sellingVal = Number(form.sellingRupees || 0);
    if (!Number.isFinite(wholesaleVal) || wholesaleVal < 0 || !Number.isFinite(sellingVal) || sellingVal < 0) {
      setProdStep(1);
      setFormError('Enter valid non-negative wholesale and selling prices');
      return;
    }

    setSaving(true);
    try {
      const payload = {
        name: trimmedName,
        categoryId: form.categoryId,
        sku: trimmedSku,
        brand: form.brand.trim(),
        size: form.size.trim(),
        description: form.description.trim(),
        sellingPricePaise: rupeesToPaise(sellingVal),
        wholesalePricePaise: rupeesToPaise(wholesaleVal),
        unit: form.unit,
        stockQty: Math.max(0, Number(form.stockQty) || 0),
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
        const created = await apiRequest<Product>('/api/v1/catalog/products', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
        if (queuedFiles.length > 0 && created?._id) {
          setUploadingId(created._id);
          try {
            const fd = new FormData();
            queuedFiles.forEach((f) => fd.append('images', f));
            const updatedImages = await apiRequest<Array<{ url: string; publicId: string }>>(
              `/api/v1/catalog/products/${created._id}/images`,
              { method: 'POST', body: fd },
            );
            setEditingId(created._id);
            setEditingImages(updatedImages);
            toast('Product created & photos uploaded', 'success');
          } catch (uploadErr) {
            setEditingId(created._id);
            setProdStep(2);
            const msg = (uploadErr as Error).message || 'Product saved, but photo upload failed';
            setFormError(msg);
            toast(`Product created, but photos failed: ${msg}`, 'error');
            await load();
            return;
          } finally {
            setUploadingId(null);
          }
        } else {
          toast('Product created', 'success');
        }
      }
      setQueuedFiles([]);
      setProdOpen(false);
      await load();
    } catch (err) {
      setFormError((err as Error).message);
    } finally {
      setSaving(false);
    }
  };

  const [archivingId, setArchivingId] = useState<string | null>(null);
  const archiveProduct = async (p: Product) => {
    if (!window.confirm(`Archive "${p.name}"? Customers will no longer see it in the catalogue.`)) {
      return;
    }
    setArchivingId(p._id);
    try {
      await apiRequest(`/api/v1/catalog/products/${p._id}`, { method: 'DELETE' });
      toast('Product archived', 'info');
      await load();
    } catch (err) {
      toast((err as Error).message, 'error');
    } finally {
      setArchivingId(null);
    }
  };

  if (loading && !catalogData) return <PageLoader />;

  const normalizedQuery = searchQuery.trim().toLowerCase();
  const filteredProducts = products.filter((p) => {
    const prodCatId = typeof p.categoryId === 'string' ? p.categoryId : p.categoryId?._id ?? '';
    if (catFilter && prodCatId !== catFilter) return false;
    if (!normalizedQuery) return true;
    return (
      p.name.toLowerCase().includes(normalizedQuery) ||
      p.sku.toLowerCase().includes(normalizedQuery) ||
      p.brand.toLowerCase().includes(normalizedQuery)
    );
  });

  const activeProducts = products.filter((p) => p.isActive);
  const availableCount = activeProducts.filter((p) => p.isAvailable).length;
  const outCount = activeProducts.filter((p) => !p.isAvailable).length;
  const archivedCount = Math.max(0, products.length - activeProducts.length);
  const lowStockCount = activeProducts.filter((p) => p.stockQty <= p.minOrderQty).length;
  const availabilityPct = calculateRatioPercent(availableCount, activeProducts.length);
  const productSegments = [
    { label: 'Available', count: availableCount, colorClass: 'bg-[#16a34a] dark:bg-[#4ade80]' },
    { label: 'Out of Stock', count: outCount, colorClass: 'bg-[#d97706] dark:bg-[#fbbf24]' },
    { label: 'Archived', count: archivedCount, colorClass: 'bg-[#dc2626] dark:bg-[#f87171]' },
  ];

  return (
    <div className="stagger-page space-y-4 lg:space-y-5">
      <DesktopPageHeader
        icon={<RiBox3Line className="h-5 w-5" />}
        title="Products"
        countLabel={`${filteredProducts.length} item${filteredProducts.length === 1 ? '' : 's'} · ${categories.length} categories`}
        actions={
          <>
            <div
              role="group"
              aria-label="Product view mode"
              className="inline-flex h-9 items-center rounded-[10px] border border-border-default bg-[var(--fintech-surface)] p-0.5"
            >
              <button
                type="button"
                onClick={() => setViewMode('grid')}
                className={`h-full rounded-[8px] px-3 text-caption-1-semibold transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-border-focus-ring cursor-pointer ${
                  viewMode === 'grid'
                    ? 'bg-[#111317] text-white shadow-2xs dark:bg-white dark:text-[#111317]'
                    : 'text-text-secondary hover:text-text-primary'
                }`}
              >
                Grid
              </button>
              <button
                type="button"
                onClick={() => setViewMode('table')}
                className={`h-full rounded-[8px] px-3 text-caption-1-semibold transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-border-focus-ring cursor-pointer ${
                  viewMode === 'table'
                    ? 'bg-[#111317] text-white shadow-2xs dark:bg-white dark:text-[#111317]'
                    : 'text-text-secondary hover:text-text-primary'
                }`}
              >
                Table
              </button>
            </div>
            <Button variant="secondary" onClick={() => setCatOpen(true)}>
              <RiAddLine className="h-4 w-4" /> Category
            </Button>
            <Button onClick={openNewProduct}>
              <RiAddLine className="h-4 w-4" /> Add Product
            </Button>
          </>
        }
      />

      <div className="flex items-center justify-between gap-2 lg:hidden">
        <PageHeading className="min-w-0 truncate">
          Products <span className="text-text-tertiary">({products.length})</span>
        </PageHeading>
        <div className="flex shrink-0 gap-2">
          <Button variant="secondary" size="sm" onClick={() => setCatOpen(true)}>
            <RiAddLine className="h-3.5 w-3.5" /> Cat
          </Button>
          <Button size="sm" onClick={openNewProduct}>
            <RiAddLine className="h-3.5 w-3.5" /> Add
          </Button>
        </div>
      </div>

      {/* Mobile Compact 3-Up Catalogue Strip */}
      <div className="grid grid-cols-3 gap-2 lg:hidden">
        <div className="rounded-2xl border border-border-default bg-[var(--fintech-surface)] px-3 py-2.5">
          <p className="text-[11px] font-medium text-text-secondary">Available</p>
          <p className="font-display mt-0.5 text-[16px] font-semibold text-text-primary tabular-nums">
            {availableCount}
          </p>
        </div>
        <div className="rounded-2xl border border-border-default bg-[var(--fintech-surface)] px-3 py-2.5">
          <p className="text-[11px] font-medium text-text-secondary">Out of Stock</p>
          <p className="font-display mt-0.5 text-[16px] font-semibold text-text-primary tabular-nums">
            {outCount}
          </p>
        </div>
        <div className="rounded-2xl border border-border-default bg-[var(--fintech-surface)] px-3 py-2.5">
          <p className="text-[11px] font-medium text-text-secondary">Categories</p>
          <p className="font-display mt-0.5 text-[16px] font-semibold text-text-primary tabular-nums">
            {categories.length}
          </p>
        </div>
      </div>

      {/* Desktop 4-Column Dashboard-Matched KPI Row */}
      <section className="stagger-grid hidden grid-cols-2 gap-4 xl:grid-cols-4 lg:grid">
        <div className="fintech-black-card flex flex-col justify-between rounded-2xl p-5 shadow-md">
          <div className="flex items-center justify-between text-[12px] font-medium text-white/70">
            <span>Active Catalogue</span>
            <span className="tabular-nums">{products.length} total</span>
          </div>
          <div className="font-display mt-2.5 text-[28px] font-semibold leading-none tracking-[-0.025em] text-white tabular-nums">
            <OdometerText value={`${activeProducts.length} SKUs`} />
          </div>
          <div>
            <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-white/15">
              <div
                className="anim-sweep h-full rounded-full bg-[#4ade80] transition-[width] duration-700"
                style={{ width: `${availabilityPct}%` }}
              />
            </div>
            <div className="mt-2.5 flex items-center justify-between text-[12px] text-white/65">
              <span>{categories.length} categories</span>
              <span className="tabular-nums">{availabilityPct}% available</span>
            </div>
          </div>
        </div>

        <div className="flex flex-col justify-between rounded-2xl border border-border-default bg-[var(--fintech-surface)] p-5 shadow-[var(--fintech-card-shadow)]">
          <div className="flex items-center justify-between text-[12px] font-medium text-text-secondary">
            <span>Catalogue Health</span>
            <span className="text-[11px] text-text-tertiary">Live stock</span>
          </div>
          <div className="font-display mt-2.5 text-[28px] font-semibold leading-none tracking-[-0.025em] text-text-primary tabular-nums">
            <OdometerText value={`${availableCount} Ready`} />
          </div>
          <div>
            <PipelineStageBar segments={productSegments} className="mt-3" />
            <div className="mt-2.5 flex items-center justify-between text-[12px] text-text-tertiary">
              <span>{outCount} unavailable</span>
              <span className="font-semibold text-text-primary">{archivedCount} archived</span>
            </div>
          </div>
        </div>

        <div className="flex flex-col justify-between rounded-2xl border border-border-default bg-[var(--fintech-surface)] p-5 shadow-[var(--fintech-card-shadow)]">
          <div className="flex items-center justify-between text-[12px] font-medium text-text-secondary">
            <span>Stock Alerts</span>
            <StatusDot tone={outCount > 0 ? 'orange' : 'green'} className="text-[11.5px]">
              {outCount > 0 ? 'Attention' : 'Healthy'}
            </StatusDot>
          </div>
          <div className="font-display mt-2.5 text-[28px] font-semibold leading-none tracking-[-0.025em] text-text-primary tabular-nums">
            <OdometerText value={`${lowStockCount} Low`} />
          </div>
          <div className="mt-3 flex items-center justify-between text-[12px] text-text-tertiary">
            <span>At or below MOQ</span>
            <span className="font-semibold text-text-primary tabular-nums">{outCount} out</span>
          </div>
        </div>

        <div className="flex flex-col justify-between rounded-2xl border border-border-default bg-[var(--fintech-surface)] p-5 shadow-[var(--fintech-card-shadow)]">
          <div className="flex items-center justify-between gap-3">
            <div>
              <p className="text-[12px] font-medium text-text-secondary">Availability</p>
              <div className="font-display mt-2.5 text-[28px] font-semibold leading-none tracking-[-0.025em] text-text-primary tabular-nums">
                <OdometerText value={`${availabilityPct}%`} />
              </div>
            </div>
            <CollectionDonut percent={availabilityPct} size={50} />
          </div>
          <div className="mt-3 flex items-center justify-between text-[12px] text-text-tertiary">
            <span>Visible to customers</span>
            <span className="font-semibold text-status-lime-text">{availableCount} active</span>
          </div>
        </div>
      </section>

      <DesktopToolbar
        filters={[
          { key: '', label: 'All Categories' },
          ...categories.map((c) => ({ key: c._id, label: c.name })),
        ]}
        activeFilter={catFilter}
        onFilterChange={setCatFilter}
        searchValue={searchQuery}
        onSearchChange={setSearchQuery}
        searchPlaceholder="Search products or SKU"
        countLabel={`${filteredProducts.length} SKU${filteredProducts.length === 1 ? '' : 's'}`}
      />

      {filteredProducts.length === 0 ? (
        <EmptyState
          icon={<RiBox3Line className="h-6 w-6" />}
          title={products.length === 0 ? 'No products yet' : 'No matching products'}
          description={
            products.length === 0
              ? 'Add a category and product to start building your catalogue.'
              : 'Try clearing your search or category filter.'
          }
        />
      ) : (
        <>
          {/* Mobile Compact Product Cards */}
          <div className="stagger-grid space-y-2.5 lg:hidden">
            {filteredProducts.map((p) => {
              const displayPrice = p.wholesalePricePaise || p.sellingPricePaise;
              const statusTone: 'red' | 'green' | 'orange' = !p.isActive
                ? 'red'
                : p.isAvailable
                  ? 'green'
                  : 'orange';
              const statusText = !p.isActive ? 'Archived' : p.isAvailable ? 'Active' : 'Out';
              return (
                <Card key={p._id} className="space-y-2.5 p-3.5">
                  <div className="flex items-center gap-2.5">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-[10px] border border-border-default bg-[var(--fintech-surface-soft)]">
                      {p.images[0]?.url ? (
                        <img src={p.images[0].url} alt={p.name} className="h-full w-full object-cover" />
                      ) : (
                        <RiBox3Line className="h-4 w-4 text-text-tertiary" />
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <p className="truncate text-[13.5px] font-semibold text-text-primary">{p.name}</p>
                        <StatusDot tone={statusTone} className="text-[11px] text-text-secondary">
                          {statusText}
                        </StatusDot>
                      </div>
                      <div className="mt-0.5 flex items-center justify-between gap-2 text-[11.5px] tabular-nums">
                        <span className="truncate text-text-secondary">
                          {p.sku} · {p.stockQty} {p.unit}
                        </span>
                        <span className="shrink-0 font-bold text-text-primary">
                          <Money paise={displayPrice} />
                        </span>
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center justify-between gap-2 border-t border-separator-border pt-2.5">
                    <span className="truncate text-[11.5px] text-text-tertiary tabular-nums">
                      MOQ {p.minOrderQty} {p.unit}
                      {p.size ? ` · ${p.size}` : ''}
                      {p.brand ? ` · ${p.brand}` : ''}
                    </span>
                    <div className="flex shrink-0 items-center gap-2">
                      <Button size="sm" variant="secondary" className="h-8" onClick={() => openEditProduct(p)}>
                        Edit
                      </Button>
                      <label
                        className={`inline-flex h-8 items-center gap-1.5 rounded-[8px] border border-border-default bg-[var(--fintech-surface-soft)] px-3 text-[12px] font-medium text-text-primary transition-opacity hover:opacity-85 ${
                          uploadingId === p._id ? 'pointer-events-none opacity-55' : 'cursor-pointer'
                        }`}
                      >
                        <RiUpload2Line className="h-3.5 w-3.5" />
                        <span>{uploadingId === p._id ? '...' : 'Photo'}</span>
                        <input
                          type="file"
                          accept="image/jpeg,image/png,image/webp"
                          multiple
                          disabled={uploadingId === p._id}
                          className="hidden"
                          onChange={(e) => {
                            void uploadImages(p._id, e.target.files);
                            e.target.value = '';
                          }}
                        />
                      </label>
                      {p.isActive && (
                        <Button
                          size="sm"
                          variant="danger"
                          className="h-8 w-8 px-0"
                          loading={archivingId === p._id}
                          aria-label={`Archive ${p.name}`}
                          onClick={() => archiveProduct(p)}
                        >
                          <RiArchiveLine className="h-3.5 w-3.5" />
                        </Button>
                      )}
                    </div>
                  </div>
                </Card>
              );
            })}
          </div>

          {/* Desktop Full-Width Product Grid or Table */}
          {viewMode === 'grid' ? (
            <div className="stagger-grid hidden gap-4 lg:grid lg:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5">
              {filteredProducts.map((p) => {
                const displayPrice = p.wholesalePricePaise || p.sellingPricePaise;
                const statusTone: 'red' | 'green' | 'orange' = !p.isActive
                  ? 'red'
                  : p.isAvailable
                    ? 'green'
                    : 'orange';
                const statusText = !p.isActive ? 'Archived' : p.isAvailable ? 'Active' : 'Out';
                return (
                  <Card key={p._id} className="flex flex-col justify-between gap-3 p-4">
                    <div className="space-y-2.5">
                      <div className="flex h-24 w-full items-center justify-center overflow-hidden rounded-xl bg-[var(--fintech-surface-soft)]">
                        {p.images[0]?.url ? (
                          <img src={p.images[0].url} alt={p.name} className="h-full w-full object-cover" />
                        ) : (
                          <RiBox3Line className="h-6 w-6 text-text-tertiary" />
                        )}
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center justify-between gap-2">
                          <p className="truncate text-[14px] font-semibold text-text-primary">{p.name}</p>
                          <StatusDot tone={statusTone} className="text-[11px] text-text-secondary">
                            {statusText}
                          </StatusDot>
                        </div>
                        <p className="mt-0.5 text-[11.5px] text-text-secondary tabular-nums">
                          {p.sku} · {p.stockQty} {p.unit}
                        </p>
                        <p className="mt-1 text-[14px] font-semibold tabular-nums">
                          <Money paise={displayPrice} />
                          <span className="text-[11px] font-normal text-text-secondary"> wholesale</span>
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center justify-between gap-2 border-t border-separator-border pt-2.5">
                      <div className="flex items-center gap-2">
                        <Button size="sm" variant="secondary" className="h-8" onClick={() => openEditProduct(p)}>
                          Edit
                        </Button>
                        <label
                          className={`inline-flex h-8 items-center gap-1.5 rounded-[8px] border border-border-default bg-[var(--fintech-surface-soft)] px-3 text-[12px] font-medium text-text-primary transition-opacity hover:opacity-85 ${
                            uploadingId === p._id ? 'pointer-events-none opacity-55' : 'cursor-pointer'
                          }`}
                        >
                          <RiUpload2Line className="h-3.5 w-3.5" />
                          <span>{uploadingId === p._id ? '...' : 'Photo'}</span>
                          <input
                            type="file"
                            accept="image/jpeg,image/png,image/webp"
                            multiple
                            disabled={uploadingId === p._id}
                            className="hidden"
                            onChange={(e) => {
                              void uploadImages(p._id, e.target.files);
                              e.target.value = '';
                            }}
                          />
                        </label>
                      </div>
                      {p.isActive && (
                        <Button
                          size="sm"
                          variant="danger"
                          className="h-8 w-8 px-0"
                          loading={archivingId === p._id}
                          aria-label={`Archive ${p.name}`}
                          onClick={() => archiveProduct(p)}
                        >
                          <RiArchiveLine className="h-3.5 w-3.5" />
                        </Button>
                      )}
                    </div>
                  </Card>
                );
              })}
            </div>
          ) : (
            <section className="hidden overflow-hidden rounded-2xl border border-border-default bg-[var(--fintech-surface)] shadow-[var(--fintech-card-shadow)] lg:block">
              <div className="flex items-center justify-between border-b border-border-default px-5 py-3.5">
                <div>
                  <h2 className="text-[15px] font-semibold text-text-primary">Product Catalogue</h2>
                  <p className="text-[12px] text-text-secondary">
                    Manage wholesale prices, stock levels, photos, and availability
                  </p>
                </div>
                <span className="text-caption-1-medium text-text-tertiary tabular-nums">
                  {filteredProducts.length} SKU{filteredProducts.length === 1 ? '' : 's'}
                </span>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-[13.5px]">
                  <thead className="border-b border-border-default bg-[var(--fintech-surface-soft)] text-[11.5px] font-semibold text-text-tertiary">
                    <tr>
                      <th className="px-5 py-3">Product</th>
                      <th className="px-5 py-3">SKU</th>
                      <th className="px-5 py-3">Stock / MOQ</th>
                      <th className="px-5 py-3">Status</th>
                      <th className="px-5 py-3 text-right">Wholesale</th>
                      <th className="px-5 py-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-separator-border">
                    {filteredProducts.map((p) => {
                      const displayPrice = p.wholesalePricePaise || p.sellingPricePaise;
                      const statusTone: 'red' | 'green' | 'orange' = !p.isActive
                        ? 'red'
                        : p.isAvailable
                          ? 'green'
                          : 'orange';
                      const statusText = !p.isActive ? 'Archived' : p.isAvailable ? 'Active' : 'Out';
                      const catName =
                        typeof p.categoryId === 'string'
                          ? categories.find((c) => c._id === p.categoryId)?.name
                          : p.categoryId?.name;
                      return (
                        <tr key={p._id} className="transition-colors hover:bg-[var(--fintech-surface-soft)]/70">
                          <td className="px-5 py-3.5">
                            <div className="flex items-center gap-3">
                              <div className="flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-border-default bg-[var(--fintech-surface-soft)]">
                                {p.images[0]?.url ? (
                                  <img src={p.images[0].url} alt={p.name} className="h-full w-full object-cover" />
                                ) : (
                                  <RiBox3Line className="h-4 w-4 text-text-tertiary" />
                                )}
                              </div>
                              <div className="min-w-0">
                                <p className="truncate font-semibold text-text-primary">{p.name}</p>
                                <p className="truncate text-[12px] text-text-secondary">
                                  {catName || 'Uncategorized'}
                                  {p.brand ? ` · ${p.brand}` : ''}
                                </p>
                              </div>
                            </div>
                          </td>
                          <td className="doc-code px-5 py-3.5 text-[12.5px] text-text-secondary whitespace-nowrap">
                            {p.sku}
                          </td>
                          <td className="px-5 py-3.5 text-text-secondary tabular-nums whitespace-nowrap">
                            {p.stockQty} {p.unit} · MOQ {p.minOrderQty}
                          </td>
                          <td className="px-5 py-3.5 whitespace-nowrap">
                            <StatusDot tone={statusTone} className="text-[12px]">
                              {statusText}
                            </StatusDot>
                          </td>
                          <td className="px-5 py-3.5 text-right font-semibold tabular-nums whitespace-nowrap">
                            <Money paise={displayPrice} />
                          </td>
                          <td className="px-5 py-3.5">
                            <div className="flex items-center justify-end gap-2">
                              <Button size="sm" variant="secondary" onClick={() => openEditProduct(p)}>
                                Edit
                              </Button>
                              <label
                                className={`inline-flex h-8 items-center gap-1.5 rounded-[8px] border border-border-default bg-[var(--fintech-surface-soft)] px-3 text-caption-1-semibold text-text-primary transition-opacity hover:opacity-85 ${
                                  uploadingId === p._id ? 'pointer-events-none opacity-55' : 'cursor-pointer'
                                }`}
                              >
                                <RiUpload2Line className="h-3.5 w-3.5" />
                                <span>{uploadingId === p._id ? '...' : 'Photo'}</span>
                                <input
                                  type="file"
                                  accept="image/jpeg,image/png,image/webp"
                                  multiple
                                  disabled={uploadingId === p._id}
                                  className="hidden"
                                  onChange={(e) => {
                                    void uploadImages(p._id, e.target.files);
                                    e.target.value = '';
                                  }}
                                />
                              </label>
                              {p.isActive && (
                                <Button
                                  size="sm"
                                  variant="danger"
                                  className="w-8 px-0"
                                  loading={archivingId === p._id}
                                  aria-label={`Archive ${p.name}`}
                                  onClick={() => archiveProduct(p)}
                                >
                                  <RiArchiveLine className="h-3.5 w-3.5" />
                                </Button>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </section>
          )}
        </>
      )}

      <Sheet
        open={catOpen}
        onClose={() => {
          setCatOpen(false);
          setCatError('');
        }}
        title="Add Category"
      >
        <form onSubmit={saveCategory} className="space-y-4">
          {catError && (
            <div
              role="alert"
              className="rounded-xl bg-status-rose-background px-3.5 py-2.5 text-[13px] font-medium text-status-rose-text"
            >
              {catError}
            </div>
          )}
          <Input
            label="Category Name"
            placeholder="e.g. Solvent Cement"
            value={catName}
            onChange={(e) => {
              setCatName(e.target.value);
              if (catError) setCatError('');
            }}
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
        size="lg"
        footer={
          <div className="flex items-center justify-between gap-2.5">
            {prodStep > 0 ? (
              <Button
                type="button"
                variant="secondary"
                onClick={() => {
                  setFormError('');
                  setProdStep((s) => Math.max(0, s - 1));
                }}
                disabled={saving}
              >
                Back
              </Button>
            ) : (
              <Button
                type="button"
                variant="secondary"
                onClick={() => setProdOpen(false)}
                disabled={saving}
              >
                Cancel
              </Button>
            )}
            {prodStep < 2 ? (
              <Button
                type="button"
                onClick={handleProductNext}
                className="flex-1 sm:flex-none sm:min-w-[140px]"
              >
                Continue
              </Button>
            ) : (
              <Button
                type="button"
                onClick={() => void saveProduct()}
                loading={saving}
                className="flex-1 sm:flex-none sm:min-w-[160px]"
              >
                {editingId ? 'Save Changes' : 'Create Product'}
              </Button>
            )}
          </div>
        }
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (prodStep < 2) handleProductNext();
            else void saveProduct();
          }}
          noValidate
          className="space-y-4"
        >
          <StepProgress
            steps={['Basics', 'Pricing & Stock', 'Photos & Publish']}
            currentStep={prodStep}
            allowJump={Boolean(editingId)}
            onSelectStep={(idx) => {
              setFormError('');
              setProdStep(idx);
            }}
          />

          {formError && (
            <div
              role="alert"
              className="rounded-xl bg-status-rose-background px-3.5 py-2.5 text-[13px] font-medium text-status-rose-text"
            >
              {formError}
            </div>
          )}

          {prodStep === 0 && (
            <>
              <Input
                label="Product Name"
                placeholder="e.g. Heavy Duty Brass Valve 2 inch"
                value={form.name}
                onChange={(e) => {
                  setForm({ ...form, name: e.target.value });
                  if (formError) setFormError('');
                }}
                required
              />

              <div className="space-y-2">
                <div className="flex items-end gap-2">
                  <div className="flex-1">
                    <Select
                      label="Category"
                      value={form.categoryId}
                      onChange={(e) => {
                        setForm({ ...form, categoryId: e.target.value });
                        if (formError) setFormError('');
                      }}
                      required
                    >
                      <option value="">
                        {categories.length === 0 ? 'No categories yet — add one' : 'Select category'}
                      </option>
                      {categories.map((c) => (
                        <option key={c._id} value={c._id}>
                          {c.name}
                        </option>
                      ))}
                    </Select>
                  </div>
                  <Button
                    type="button"
                    variant="secondary"
                    className="h-[40px] shrink-0"
                    onClick={() => setInlineCatOpen((v) => !v)}
                  >
                    <RiAddLine className="h-4 w-4" /> New
                  </Button>
                </div>

                {inlineCatOpen && (
                  <div className="flex items-center gap-2 rounded-xl bg-[var(--fintech-surface-soft)] p-2.5">
                    <input
                      type="text"
                      placeholder="Enter new category name..."
                      value={inlineCatName}
                      onChange={(e) => setInlineCatName(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          void createInlineCategory();
                        }
                      }}
                      className="h-9 flex-1 rounded-lg border border-border-default bg-[var(--fintech-surface)] px-3 text-body-2-regular text-text-primary outline-none focus:border-border-focus"
                    />
                    <Button
                      type="button"
                      loading={creatingCat}
                      onClick={() => void createInlineCategory()}
                    >
                      Add
                    </Button>
                  </div>
                )}
              </div>

              <div className="grid grid-cols-2 gap-3">
                <Input
                  label="SKU / Code"
                  placeholder="e.g. KE-VLV-200"
                  value={form.sku}
                  onChange={(e) => {
                    setForm({ ...form, sku: e.target.value });
                    if (formError) setFormError('');
                  }}
                  required
                />
                <Select
                  label="Unit"
                  value={form.unit}
                  onChange={(e) => setForm({ ...form, unit: e.target.value as ProductUnit })}
                >
                  {PRODUCT_UNITS.map((u) => (
                    <option key={u} value={u}>
                      {u}
                    </option>
                  ))}
                </Select>
              </div>
            </>
          )}

          {prodStep === 1 && (
            <>
              <div className="grid grid-cols-2 gap-3">
                <Input
                  label="Wholesale (₹)"
                  type="number"
                  step="0.01"
                  min={0}
                  placeholder="0.00"
                  value={form.wholesaleRupees}
                  onChange={(e) => setForm({ ...form, wholesaleRupees: e.target.value })}
                  required
                />
                <Input
                  label="Selling Price (₹)"
                  type="number"
                  step="0.01"
                  min={0}
                  placeholder="0.00"
                  value={form.sellingRupees}
                  onChange={(e) => setForm({ ...form, sellingRupees: e.target.value })}
                  required
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <Input
                  label="Stock Qty"
                  type="number"
                  min={0}
                  value={form.stockQty}
                  onChange={(e) => setForm({ ...form, stockQty: e.target.value })}
                />
                <Input
                  label="Min Order Qty"
                  type="number"
                  min={1}
                  value={form.minOrderQty}
                  onChange={(e) => setForm({ ...form, minOrderQty: e.target.value })}
                />
              </div>
            </>
          )}

          {prodStep === 2 && (
            <>
              <div className="space-y-2 rounded-xl bg-[var(--fintech-surface-soft)] p-3.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[12.5px] font-semibold text-text-primary">Product Photos</span>
                  <label
                    className={`inline-flex h-8 items-center gap-1.5 rounded-lg border border-border-default bg-[var(--fintech-surface)] px-3 text-[12px] font-semibold text-text-primary transition-opacity hover:opacity-85 ${
                      editingId && uploadingId === editingId
                        ? 'pointer-events-none opacity-55'
                        : 'cursor-pointer'
                    }`}
                  >
                    <RiUpload2Line className="h-3.5 w-3.5" />
                    <span>
                      {editingId && uploadingId === editingId ? 'Uploading...' : 'Add Photos'}
                    </span>
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      multiple
                      disabled={Boolean(editingId && uploadingId === editingId)}
                      className="hidden"
                      onChange={(e) => {
                        const files = e.target.files;
                        if (!files || files.length === 0) return;
                        if (editingId) {
                          void uploadImages(editingId, files, true);
                        } else {
                          setQueuedFiles((prev) => [...prev, ...Array.from(files)].slice(0, 6));
                        }
                        e.target.value = '';
                      }}
                    />
                  </label>
                </div>

                {editingId ? (
                  editingImages.length === 0 ? (
                    <p className="text-[12px] text-text-secondary">
                      No photos uploaded yet. Select up to 6 JPG/PNG/WebP images.
                    </p>
                  ) : (
                    <div className="flex flex-wrap gap-2 pt-1">
                      {editingImages.map((img) => (
                        <div
                          key={img.publicId}
                          className="relative h-16 w-16 shrink-0 overflow-hidden rounded-xl border border-border-default bg-[var(--fintech-surface)]"
                        >
                          <img src={img.url} alt="" className="h-full w-full object-cover" />
                          <button
                            type="button"
                            disabled={uploadingId === editingId}
                            onClick={() => void removeProductImage(editingId, img.publicId)}
                            aria-label="Delete product photo"
                            className="absolute right-1 top-1 flex h-5 w-5 items-center justify-center rounded-full bg-black/70 text-white cursor-pointer"
                          >
                            <RiDeleteBinLine className="h-3 w-3" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )
                ) : queuedFiles.length === 0 ? (
                  <p className="text-[12px] text-text-secondary">
                    Optional: attach photos now to upload right after creating.
                  </p>
                ) : (
                  <div className="flex flex-wrap gap-2 pt-1">
                    {queuedFiles.map((file, idx) => (
                      <QueuedImagePreview
                        key={`${file.name}-${idx}`}
                        file={file}
                        onRemove={() =>
                          setQueuedFiles((prev) => prev.filter((_, i) => i !== idx))
                        }
                      />
                    ))}
                  </div>
                )}
              </div>

              <div className="grid grid-cols-2 gap-3">
                <Input
                  label="Brand"
                  placeholder="Optional"
                  value={form.brand}
                  onChange={(e) => setForm({ ...form, brand: e.target.value })}
                />
                <Input
                  label="Size"
                  placeholder="Optional"
                  value={form.size}
                  onChange={(e) => setForm({ ...form, size: e.target.value })}
                />
              </div>

              <Textarea
                label="Description"
                placeholder="Optional specs, packing details..."
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
              />

              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                <ToggleSwitch
                  checked={form.isAvailable}
                  onChange={(next) => setForm({ ...form, isAvailable: next })}
                  label="Available for ordering"
                />
                <ToggleSwitch
                  checked={form.isActive}
                  onChange={(next) => setForm({ ...form, isActive: next })}
                  label="Visible in catalogue"
                />
              </div>
            </>
          )}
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

export function AdminCustomersPage({ initialFilter = '' }: { initialFilter?: string } = {}) {
  const { liveTick, toast } = useApp();
  const [statusFilter, setStatusFilter] = useState(initialFilter);
  const [searchQuery, setSearchQuery] = useState('');
  const [createOpen, setCreateOpen] = useState(false);
  const [custStep, setCustStep] = useState(0);
  const [custError, setCustError] = useState('');
  const [qrOpen, setQrOpen] = useState(false);
  const [manageTarget, setManageTarget] = useState<CustomerRow | null>(null);
  const [ledgerTarget, setLedgerTarget] = useState<CustomerRow | null>(null);
  const [resetTarget, setResetTarget] = useState<CustomerRow | null>(null);
  const [sessionsTarget, setSessionsTarget] = useState<CustomerRow | null>(null);
  const [customerSessions, setCustomerSessions] = useState<
    Array<{ sessionId: string; deviceLabel: string; lastActiveAt: string }>
  >([]);
  const [sessionsLoading, setSessionsLoading] = useState(false);
  const [sessionBusyId, setSessionBusyId] = useState<string | null>(null);
  const [busyCustId, setBusyCustId] = useState<string | null>(null);
  const [newPwd, setNewPwd] = useState('');
  const [saving, setSaving] = useState(false);
  const [newCust, setNewCust] = useState({ name: '', companyName: '', mobile: '', password: '', address: '', gstNumber: '' });

  const q = statusFilter ? `?status=${statusFilter}` : '';
  const {
    data: customers = [],
    loading,
    refetch: load,
  } = useCachedQuery<CustomerRow[]>(
    `admin:customers:${statusFilter}`,
    () => apiRequest<CustomerRow[]>(`/api/v1/customers${q}`),
    {
      refreshToken: liveTick,
      onError: (err) => toast(err.message, 'error'),
    },
  );

  const updateStatus = async (id: string, status: string) => {
    setBusyCustId(id);
    try {
      await apiRequest(`/api/v1/customers/${id}`, {
        method: 'PATCH',
        body: JSON.stringify({ status, isActive: status === 'APPROVED' }),
      });
      toast(`Customer ${status.toLowerCase()}`, 'success');
      load();
    } catch (err) {
      toast((err as Error).message, 'error');
    } finally {
      setBusyCustId(null);
    }
  };

  const openCreateCustomer = () => {
    setCustStep(0);
    setCustError('');
    setNewCust({ name: '', companyName: '', mobile: '', password: '', address: '', gstNumber: '' });
    setCreateOpen(true);
  };

  const handleCustNext = () => {
    const cleanedMobile = newCust.mobile.trim().replace(/\s+/g, '');
    if (newCust.name.trim().length < 2) {
      setCustError('Customer name must be at least 2 characters');
      return;
    }
    if (newCust.companyName.trim().length < 2) {
      setCustError('Company / shop name is required');
      return;
    }
    if (!/^[6-9]\d{9}$/.test(cleanedMobile)) {
      setCustError('Enter a valid 10-digit Indian mobile number');
      return;
    }
    if (newCust.password.length < 8 || !/[A-Za-z]/.test(newCust.password) || !/\d/.test(newCust.password)) {
      setCustError('Password must be 8+ characters with at least one letter and one number');
      return;
    }
    setCustError('');
    setCustStep(1);
  };

  const handleCreate = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (saving) return;
    setCustError('');
    setSaving(true);
    try {
      await apiRequest('/api/v1/customers', {
        method: 'POST',
        body: JSON.stringify({ ...newCust, autoApprove: true }),
      });
      setCreateOpen(false);
      setCustStep(0);
      setNewCust({ name: '', companyName: '', mobile: '', password: '', address: '', gstNumber: '' });
      toast('Customer added & approved', 'success');
      load();
    } catch (err) {
      setCustError((err as Error).message);
    } finally {
      setSaving(false);
    }
  };

  const openSessions = async (c: CustomerRow) => {
    setSessionsTarget(c);
    setCustomerSessions([]);
    setSessionsLoading(true);
    try {
      const list = await apiRequest<Array<{ sessionId: string; deviceLabel: string; lastActiveAt: string }>>(
        `/api/v1/customers/${c._id}/sessions`,
      );
      setCustomerSessions(list);
    } catch (err) {
      toast((err as Error).message, 'error');
    } finally {
      setSessionsLoading(false);
    }
  };

  const revokeCustomerSession = async (sessionId: string) => {
    if (!sessionsTarget) return;
    setSessionBusyId(sessionId);
    try {
      await apiRequest(
        `/api/v1/customers/${sessionsTarget._id}/sessions/${encodeURIComponent(sessionId)}`,
        { method: 'DELETE' },
      );
      toast('Customer session terminated', 'info');
      await openSessions(sessionsTarget);
    } catch (err) {
      toast((err as Error).message, 'error');
    } finally {
      setSessionBusyId(null);
    }
  };

  const logoutCustomerAll = async () => {
    if (!sessionsTarget) return;
    setSessionBusyId('ALL');
    try {
      await apiRequest(`/api/v1/customers/${sessionsTarget._id}/logout-all`, { method: 'POST' });
      toast('Customer signed out from all devices', 'info');
      setCustomerSessions([]);
    } catch (err) {
      toast((err as Error).message, 'error');
    } finally {
      setSessionBusyId(null);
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

  const normalizedCustQuery = searchQuery.trim().toLowerCase();
  const filteredCustomers = normalizedCustQuery
    ? customers.filter(
        (c) =>
          c.companyName.toLowerCase().includes(normalizedCustQuery) ||
          c.name.toLowerCase().includes(normalizedCustQuery) ||
          c.mobile.toLowerCase().includes(normalizedCustQuery) ||
          c.customerCode.toLowerCase().includes(normalizedCustQuery),
      )
    : customers;

  const pendingCount = customers.filter((c) => c.status === 'PENDING').length;
  const approvedCount = customers.filter((c) => c.status === 'APPROVED').length;
  const inactiveCount = Math.max(0, customers.length - pendingCount - approvedCount);
  const approvedPct = calculateRatioPercent(approvedCount, customers.length);
  const totalDuePaise = customers.reduce((sum, c) => sum + Math.max(0, c.cachedOutstandingPaise), 0);
  const dueAccountsCount = customers.filter((c) => c.cachedOutstandingPaise > 0).length;
  const customerSegments = [
    { label: 'Approved', count: approvedCount, colorClass: 'bg-[#16a34a] dark:bg-[#4ade80]' },
    { label: 'Pending', count: pendingCount, colorClass: 'bg-[#d97706] dark:bg-[#fbbf24]' },
    { label: 'Inactive', count: inactiveCount, colorClass: 'bg-[#dc2626] dark:bg-[#f87171]' },
  ];

  return (
    <div className="stagger-page space-y-4 lg:space-y-5">
      <DesktopPageHeader
        icon={<RiGroupLine className="h-5 w-5" />}
        title="Customers"
        countLabel={`${filteredCustomers.length} account${filteredCustomers.length === 1 ? '' : 's'}`}
        actions={
          <>
            <Button variant="secondary" onClick={() => setQrOpen(true)}>
              <RiQrCodeLine className="h-4 w-4" /> Customer QR
            </Button>
            <Button onClick={openCreateCustomer}>
              <RiAddLine className="h-4 w-4" /> Add Customer
            </Button>
          </>
        }
      />

      <div className="flex items-center justify-between gap-2 lg:hidden">
        <PageHeading className="truncate">Customers</PageHeading>
        <div className="flex shrink-0 gap-2">
          <Button size="sm" variant="secondary" onClick={() => setQrOpen(true)}>
            <RiQrCodeLine className="h-4 w-4" /> QR
          </Button>
          <Button size="sm" onClick={openCreateCustomer}>
            <RiAddLine className="h-4 w-4" /> Add
          </Button>
        </div>
      </div>

      {/* Mobile Compact 3-Up Client Strip */}
      <div className="grid grid-cols-3 gap-2 lg:hidden">
        <div className="rounded-2xl border border-border-default bg-[var(--fintech-surface)] px-3 py-2.5">
          <p className="text-[11px] font-medium text-text-secondary">Pending</p>
          <p className="font-display mt-0.5 text-[16px] font-semibold text-text-primary tabular-nums">
            {pendingCount}
          </p>
        </div>
        <div className="rounded-2xl border border-border-default bg-[var(--fintech-surface)] px-3 py-2.5">
          <p className="text-[11px] font-medium text-text-secondary">Approved</p>
          <p className="font-display mt-0.5 text-[16px] font-semibold text-text-primary tabular-nums">
            {approvedCount}
          </p>
        </div>
        <div className="fintech-black-card rounded-2xl px-3 py-2.5">
          <p className="text-[11px] font-medium text-white/70">Total Due</p>
          <p className="font-display mt-0.5 text-[15px] font-semibold text-white tabular-nums">
            <Money paise={totalDuePaise} compact />
          </p>
        </div>
      </div>

      {/* Desktop 4-Column Dashboard-Matched KPI Row */}
      <section className="stagger-grid hidden grid-cols-2 gap-4 xl:grid-cols-4 lg:grid">
        <div className="fintech-black-card flex flex-col justify-between rounded-2xl p-5 shadow-md">
          <div className="flex items-center justify-between text-[12px] font-medium text-white/70">
            <span>Total Accounts</span>
            <span className="tabular-nums">{approvedCount} active</span>
          </div>
          <div className="font-display mt-2.5 text-[28px] font-semibold leading-none tracking-[-0.025em] text-white tabular-nums">
            <OdometerText value={`${customers.length} Clients`} />
          </div>
          <div>
            <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-white/15">
              <div
                className="anim-sweep h-full rounded-full bg-[#4ade80] transition-[width] duration-700"
                style={{ width: `${approvedPct}%` }}
              />
            </div>
            <div className="mt-2.5 flex items-center justify-between text-[12px] text-white/65">
              <span>{dueAccountsCount} with dues</span>
              <span className="tabular-nums">{approvedPct}% approved</span>
            </div>
          </div>
        </div>

        <div
          onClick={() => setStatusFilter(statusFilter === 'PENDING' ? '' : 'PENDING')}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              setStatusFilter(statusFilter === 'PENDING' ? '' : 'PENDING');
            }
          }}
          role="button"
          tabIndex={0}
          className="flex cursor-pointer flex-col justify-between rounded-2xl border border-border-default bg-[var(--fintech-surface)] p-5 shadow-[var(--fintech-card-shadow)] transition-all duration-150 hover:-translate-y-0.5 hover:border-border-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-border-focus"
        >
          <div className="flex items-center justify-between text-[12px] font-medium text-text-secondary">
            <span>Pending Signups</span>
            <StatusDot tone={pendingCount > 0 ? 'orange' : 'green'} className="text-[11.5px]">
              {pendingCount > 0 ? 'Review' : 'Clear'}
            </StatusDot>
          </div>
          <div className="font-display mt-2.5 text-[28px] font-semibold leading-none tracking-[-0.025em] text-text-primary tabular-nums">
            <OdometerText value={String(pendingCount)} />
          </div>
          <div className="mt-3 flex items-center justify-between text-[12px] text-text-tertiary">
            <span>{pendingCount > 0 ? 'Click to filter pending' : 'No signups waiting'}</span>
            <span className="font-semibold text-text-primary">Approval queue</span>
          </div>
        </div>

        <div className="flex flex-col justify-between rounded-2xl border border-border-default bg-[var(--fintech-surface)] p-5 shadow-[var(--fintech-card-shadow)]">
          <div className="flex items-center justify-between text-[12px] font-medium text-text-secondary">
            <span>Account Status</span>
            <span className="text-[11px] text-text-tertiary">{customers.length} total</span>
          </div>
          <div className="font-display mt-2.5 text-[28px] font-semibold leading-none tracking-[-0.025em] text-text-primary tabular-nums">
            <OdometerText value={`${approvedCount} Approved`} />
          </div>
          <div>
            <PipelineStageBar segments={customerSegments} className="mt-3" />
            <div className="mt-2.5 flex items-center justify-between text-[12px] text-text-tertiary">
              <span>{pendingCount} pending</span>
              <span className="font-semibold text-text-primary">{inactiveCount} inactive</span>
            </div>
          </div>
        </div>

        <div className="flex flex-col justify-between rounded-2xl border border-border-default bg-[var(--fintech-surface)] p-5 shadow-[var(--fintech-card-shadow)]">
          <div className="flex items-center justify-between text-[12px] font-medium text-text-secondary">
            <span>Total Receivables</span>
            <span className="text-[11px] text-text-tertiary">{dueAccountsCount} due</span>
          </div>
          <div className="font-display mt-2.5 text-[28px] font-semibold leading-none tracking-[-0.025em] text-text-primary tabular-nums">
            <Money paise={totalDuePaise} compact animate />
          </div>
          <div className="mt-3 flex items-center justify-between text-[12px] text-text-tertiary">
            <span>Outstanding balance</span>
            <span className="font-semibold text-text-primary">Synced ledger</span>
          </div>
        </div>
      </section>

      <DesktopToolbar
        filters={[
          { key: '', label: 'All' },
          { key: 'PENDING', label: 'Pending' },
          { key: 'APPROVED', label: 'Approved' },
          { key: 'REJECTED', label: 'Rejected' },
          { key: 'SUSPENDED', label: 'Suspended' },
        ]}
        activeFilter={statusFilter}
        onFilterChange={setStatusFilter}
        searchValue={searchQuery}
        onSearchChange={setSearchQuery}
        searchPlaceholder="Search company, contact or mobile"
        countLabel={`${filteredCustomers.length} client${filteredCustomers.length === 1 ? '' : 's'}`}
      />

      {loading && customers.length === 0 ? (
        <PageLoader />
      ) : filteredCustomers.length === 0 ? (
        <EmptyState icon={<RiGroupLine className="h-6 w-6" />} title="No matching customers" />
      ) : (
        <>
          {/* Mobile Separated Client Cards */}
          <div className="stagger-grid space-y-2.5 lg:hidden">
            {filteredCustomers.map((c) => {
              const statusLabel = c.status.charAt(0) + c.status.slice(1).toLowerCase();
              const statusTone = orderStatusTone(c.status);
              return (
                <Card key={c._id} className="space-y-2.5 p-3.5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="truncate text-[14px] font-semibold text-text-primary">
                        {c.companyName}
                      </p>
                      <p className="mt-0.5 truncate text-[12px] text-text-secondary">
                        {c.name} · {c.mobile}
                      </p>
                    </div>
                    <StatusDot tone={statusTone} className="text-[11.5px] text-text-secondary">
                      {statusLabel}
                    </StatusDot>
                  </div>

                  <div className="grid grid-cols-3 gap-1 rounded-[10px] bg-[var(--fintech-surface-soft)] px-2.5 py-2 text-center tabular-nums">
                    <div>
                      <p className="text-[10.5px] font-medium text-text-tertiary">Billed</p>
                      <p className="mt-0.5 text-[13px] font-bold text-text-primary">
                        <Money paise={c.cachedTotalBilledPaise} compact />
                      </p>
                    </div>
                    <div>
                      <p className="text-[10.5px] font-medium text-text-tertiary">Paid</p>
                      <p className="mt-0.5 text-[13px] font-bold text-text-primary">
                        <Money paise={c.cachedTotalPaidPaise} compact />
                      </p>
                    </div>
                    <div>
                      <p className="text-[10.5px] font-medium text-text-tertiary">Due</p>
                      <p
                        className={`mt-0.5 text-[13px] font-bold ${
                          c.cachedOutstandingPaise > 0
                            ? 'text-[#dc2626] dark:text-[#f87171]'
                            : 'text-text-primary'
                        }`}
                      >
                        <Money paise={Math.max(0, c.cachedOutstandingPaise)} compact />
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 border-t border-separator-border pt-2.5">
                    {c.status === 'PENDING' ? (
                      <>
                        <Button
                          size="sm"
                          variant="danger"
                          className="h-8 flex-1"
                          loading={busyCustId === c._id}
                          onClick={() => updateStatus(c._id, 'REJECTED')}
                        >
                          Reject
                        </Button>
                        <Button
                          size="sm"
                          className="h-8 flex-1"
                          loading={busyCustId === c._id}
                          onClick={() => updateStatus(c._id, 'APPROVED')}
                        >
                          Approve
                        </Button>
                        <Button
                          size="sm"
                          variant="secondary"
                          className="h-8 w-8 px-0"
                          aria-label={`Manage ${c.companyName}`}
                          onClick={() => setManageTarget(c)}
                        >
                          <RiMore2Fill className="h-4 w-4" />
                        </Button>
                      </>
                    ) : (
                      <>
                        <Button
                          size="sm"
                          variant="secondary"
                          className="h-8 flex-1"
                          onClick={() => setLedgerTarget(c)}
                        >
                          <RiFileList3Line className="h-3.5 w-3.5" /> Ledger
                        </Button>
                        <Button
                          size="sm"
                          variant="secondary"
                          className="h-8 flex-1"
                          onClick={() => setManageTarget(c)}
                        >
                          Manage
                        </Button>
                      </>
                    )}
                  </div>
                </Card>
              );
            })}
          </div>

          {/* Desktop Pro Data Table (Dashboard-Matched Section Wrapper) */}
          <section className="hidden overflow-hidden rounded-2xl border border-border-default bg-[var(--fintech-surface)] shadow-[var(--fintech-card-shadow)] lg:block">
            <div className="flex items-center justify-between border-b border-border-default px-5 py-3.5">
              <div>
                <h2 className="text-[15px] font-semibold text-text-primary">Client Accounts</h2>
                <p className="text-[12px] text-text-secondary">
                  Review signups, inspect outstanding balances, send ledgers, and manage access
                </p>
              </div>
              <span className="text-caption-1-medium text-text-tertiary tabular-nums">
                {filteredCustomers.length} account{filteredCustomers.length === 1 ? '' : 's'}
              </span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-[13.5px]">
              <thead className="border-b border-border-default bg-[var(--fintech-surface-soft)] text-[11.5px] font-semibold text-text-tertiary">
                <tr>
                  <th className="px-5 py-3">Company &amp; Contact</th>
                  <th className="px-5 py-3">Status</th>
                  <th className="px-5 py-3 text-right">Billed</th>
                  <th className="px-5 py-3 text-right">Paid</th>
                  <th className="px-5 py-3 text-right">Outstanding</th>
                  <th className="px-5 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-separator-border">
                {filteredCustomers.map((c) => {
                  const statusLabel = c.status.charAt(0) + c.status.slice(1).toLowerCase();
                  return (
                    <tr key={c._id} className="transition-colors hover:bg-[var(--fintech-surface-soft)]/70">
                      <td className="px-5 py-3.5">
                        <p className="font-semibold text-text-primary">{c.companyName}</p>
                        <p className="text-[12px] text-text-secondary">
                          {c.name} · {c.mobile}
                        </p>
                      </td>
                      <td className="px-5 py-3.5">
                        <StatusDot tone={orderStatusTone(c.status)} className="text-[12px]">
                          {statusLabel}
                        </StatusDot>
                      </td>
                      <td className="px-5 py-3.5 text-right font-medium tabular-nums">
                        <Money paise={c.cachedTotalBilledPaise} />
                      </td>
                      <td className="px-5 py-3.5 text-right font-medium tabular-nums">
                        <Money paise={c.cachedTotalPaidPaise} />
                      </td>
                      <td
                        className={`px-5 py-3.5 text-right font-semibold tabular-nums ${
                          c.cachedOutstandingPaise > 0
                            ? 'text-[#dc2626] dark:text-[#f87171]'
                            : 'text-text-primary'
                        }`}
                      >
                        <Money paise={Math.max(0, c.cachedOutstandingPaise)} />
                      </td>
                      <td className="px-5 py-3.5">
                        <div className="flex items-center justify-end gap-2">
                          {c.status === 'PENDING' ? (
                            <>
                              <Button
                                size="sm"
                                loading={busyCustId === c._id}
                                onClick={() => updateStatus(c._id, 'APPROVED')}
                              >
                                Approve
                              </Button>
                              <Button
                                size="sm"
                                variant="danger"
                                loading={busyCustId === c._id}
                                onClick={() => updateStatus(c._id, 'REJECTED')}
                              >
                                Reject
                              </Button>
                              <Button
                                size="sm"
                                variant="secondary"
                                className="w-8 px-0"
                                aria-label={`Manage ${c.companyName}`}
                                onClick={() => setManageTarget(c)}
                              >
                                <RiMore2Fill className="h-4 w-4" />
                              </Button>
                            </>
                          ) : (
                            <>
                              <Button size="sm" variant="secondary" onClick={() => setLedgerTarget(c)}>
                                <RiFileList3Line className="h-3.5 w-3.5" /> Ledger
                              </Button>
                              <Button size="sm" variant="secondary" onClick={() => setManageTarget(c)}>
                                Manage
                              </Button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            </div>
          </section>
        </>
      )}

      <Sheet
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Add Customer"
        footer={
          <div className="flex items-center justify-between gap-2.5">
            {custStep > 0 ? (
              <Button type="button" variant="secondary" onClick={() => setCustStep(0)} disabled={saving}>
                Back
              </Button>
            ) : (
              <Button type="button" variant="secondary" onClick={() => setCreateOpen(false)} disabled={saving}>
                Cancel
              </Button>
            )}
            {custStep === 0 ? (
              <Button type="button" onClick={handleCustNext} className="flex-1 sm:flex-none sm:min-w-[140px]">
                Continue
              </Button>
            ) : (
              <Button
                type="button"
                loading={saving}
                onClick={() => void handleCreate()}
                className="flex-1 sm:flex-none sm:min-w-[160px]"
              >
                Create &amp; Approve
              </Button>
            )}
          </div>
        }
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (custStep === 0) handleCustNext();
            else void handleCreate();
          }}
          noValidate
          className="space-y-3"
        >
          <StepProgress steps={['Account', 'Business Info']} currentStep={custStep} onSelectStep={setCustStep} />
          {custError && (
            <div
              role="alert"
              className="rounded-xl bg-status-rose-background px-3.5 py-2.5 text-[13px] font-medium text-status-rose-text"
            >
              {custError}
            </div>
          )}
          {custStep === 0 && (
            <>
              <Input label="Customer Name" value={newCust.name} onChange={(e) => setNewCust({ ...newCust, name: e.target.value })} required />
              <Input label="Company / Shop Name" value={newCust.companyName} onChange={(e) => setNewCust({ ...newCust, companyName: e.target.value })} required />
              <Input label="Mobile Number" value={newCust.mobile} onChange={(e) => setNewCust({ ...newCust, mobile: e.target.value })} required />
              <Input label="Initial Password" type="password" value={newCust.password} onChange={(e) => setNewCust({ ...newCust, password: e.target.value })} required />
            </>
          )}
          {custStep === 1 && (
            <>
              <Input label="Address (optional)" value={newCust.address} onChange={(e) => setNewCust({ ...newCust, address: e.target.value })} />
              <Input label="GST Number (optional)" value={newCust.gstNumber} onChange={(e) => setNewCust({ ...newCust, gstNumber: e.target.value })} />
            </>
          )}
        </form>
      </Sheet>

      <Sheet open={qrOpen} onClose={() => setQrOpen(false)} title="Share Customer App">
        <CustomerQrShareCard />
      </Sheet>

      <Sheet
        open={Boolean(manageTarget)}
        onClose={() => setManageTarget(null)}
        title={manageTarget?.companyName ?? 'Manage Customer'}
      >
        {manageTarget && (
          <div className="space-y-3.5">
            <div className="space-y-2 rounded-[14px] border border-border-default bg-[var(--fintech-surface-soft)] p-3.5 text-[13px]">
              <div className="flex justify-between gap-2">
                <span className="text-text-secondary">Contact</span>
                <span className="font-semibold text-text-primary">{manageTarget.name}</span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-text-secondary">Mobile</span>
                <span className="font-medium text-text-primary tabular-nums">{manageTarget.mobile}</span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-text-secondary">Status</span>
                <StatusDot tone={orderStatusTone(manageTarget.status)} className="text-[12px]">
                  {manageTarget.status.charAt(0) + manageTarget.status.slice(1).toLowerCase()}
                </StatusDot>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-1 rounded-[12px] border border-border-default bg-[var(--fintech-surface-soft)] px-2.5 py-2.5 text-center tabular-nums">
              <div>
                <p className="text-[10.5px] font-medium text-text-tertiary">Total Billed</p>
                <p className="mt-0.5 text-[13px] font-bold text-text-primary">
                  <Money paise={manageTarget.cachedTotalBilledPaise} compact />
                </p>
              </div>
              <div>
                <p className="text-[10.5px] font-medium text-text-tertiary">Total Paid</p>
                <p className="mt-0.5 text-[13px] font-bold text-text-primary">
                  <Money paise={manageTarget.cachedTotalPaidPaise} compact />
                </p>
              </div>
              <div>
                <p className="text-[10.5px] font-medium text-text-tertiary">Outstanding</p>
                <p
                  className={`mt-0.5 text-[13px] font-bold ${
                    manageTarget.cachedOutstandingPaise > 0
                      ? 'text-[#dc2626] dark:text-[#f87171]'
                      : 'text-text-primary'
                  }`}
                >
                  <Money paise={Math.max(0, manageTarget.cachedOutstandingPaise)} compact />
                </p>
              </div>
            </div>

            <div className="divide-y divide-separator-border overflow-hidden rounded-[14px] border border-border-default bg-[var(--fintech-surface)]">
              <button
                type="button"
                onClick={() => {
                  const t = manageTarget;
                  setManageTarget(null);
                  setLedgerTarget(t);
                }}
                className="flex w-full items-center justify-between gap-3 px-3.5 py-3 text-left transition-colors hover:bg-[var(--fintech-surface-soft)] cursor-pointer"
              >
                <div className="flex items-center gap-3">
                  <RiFileList3Line className="h-4 w-4 text-text-secondary" />
                  <div>
                    <p className="text-[13px] font-semibold text-text-primary">Send Ledger Statement</p>
                    <p className="text-[11.5px] text-text-secondary">Share PDF or balance summary</p>
                  </div>
                </div>
                <RiArrowRightSLine className="h-4 w-4 text-text-tertiary" />
              </button>

              <button
                type="button"
                onClick={() => {
                  const t = manageTarget;
                  setManageTarget(null);
                  setResetTarget(t);
                }}
                className="flex w-full items-center justify-between gap-3 px-3.5 py-3 text-left transition-colors hover:bg-[var(--fintech-surface-soft)] cursor-pointer"
              >
                <div className="flex items-center gap-3">
                  <RiKey2Line className="h-4 w-4 text-text-secondary" />
                  <div>
                    <p className="text-[13px] font-semibold text-text-primary">Reset Password</p>
                    <p className="text-[11.5px] text-text-secondary">Set a new login password</p>
                  </div>
                </div>
                <RiArrowRightSLine className="h-4 w-4 text-text-tertiary" />
              </button>

              <button
                type="button"
                onClick={() => {
                  const t = manageTarget;
                  setManageTarget(null);
                  void openSessions(t);
                }}
                className="flex w-full items-center justify-between gap-3 px-3.5 py-3 text-left transition-colors hover:bg-[var(--fintech-surface-soft)] cursor-pointer"
              >
                <div className="flex items-center gap-3">
                  <RiComputerLine className="h-4 w-4 text-text-secondary" />
                  <div>
                    <p className="text-[13px] font-semibold text-text-primary">Active Device Sessions</p>
                    <p className="text-[11.5px] text-text-secondary">View or sign out logged-in devices</p>
                  </div>
                </div>
                <RiArrowRightSLine className="h-4 w-4 text-text-tertiary" />
              </button>
            </div>

            <div className="pt-1">
              {manageTarget.status === 'APPROVED' && (
                <Button
                  variant="danger"
                  className="w-full"
                  loading={busyCustId === manageTarget._id}
                  onClick={async () => {
                    await updateStatus(manageTarget._id, 'SUSPENDED');
                    setManageTarget(null);
                  }}
                >
                  Suspend Customer
                </Button>
              )}
              {(manageTarget.status === 'SUSPENDED' || manageTarget.status === 'REJECTED') && (
                <Button
                  className="w-full"
                  loading={busyCustId === manageTarget._id}
                  onClick={async () => {
                    await updateStatus(manageTarget._id, 'APPROVED');
                    setManageTarget(null);
                  }}
                >
                  {manageTarget.status === 'REJECTED' ? 'Approve Customer' : 'Reactivate Customer'}
                </Button>
              )}
              {manageTarget.status === 'PENDING' && (
                <div className="grid grid-cols-2 gap-2">
                  <Button
                    variant="danger"
                    className="w-full"
                    loading={busyCustId === manageTarget._id}
                    onClick={async () => {
                      await updateStatus(manageTarget._id, 'REJECTED');
                      setManageTarget(null);
                    }}
                  >
                    Reject
                  </Button>
                  <Button
                    className="w-full"
                    loading={busyCustId === manageTarget._id}
                    onClick={async () => {
                      await updateStatus(manageTarget._id, 'APPROVED');
                      setManageTarget(null);
                    }}
                  >
                    Approve
                  </Button>
                </div>
              )}
            </div>
          </div>
        )}
      </Sheet>

      <SendLedgerSheet target={ledgerTarget} onClose={() => setLedgerTarget(null)} />

      <Sheet
        open={Boolean(resetTarget)}
        onClose={() => {
          setResetTarget(null);
          setNewPwd('');
        }}
        title={`Reset Password — ${resetTarget?.name}`}
      >
        <form onSubmit={handleResetPwd} className="space-y-3">
          <Input label="New Password (min 8 chars)" type="password" value={newPwd} onChange={(e) => setNewPwd(e.target.value)} required />
          <Button type="submit" loading={saving} className="w-full">Reset Password</Button>
        </form>
      </Sheet>

      <Sheet
        open={Boolean(sessionsTarget)}
        onClose={() => {
          setSessionsTarget(null);
          setCustomerSessions([]);
        }}
        title={`Active Sessions — ${sessionsTarget?.companyName}`}
      >
        <div className="space-y-3">
          {sessionsLoading ? (
            <PageLoader />
          ) : customerSessions.length === 0 ? (
            <p className="py-4 text-center text-[14px] text-text-secondary">
              No active device sessions.
            </p>
          ) : (
            <div className="divide-y divide-separator-border rounded-xl bg-[var(--fintech-surface-soft)] px-4">
              {customerSessions.map((s) => (
                <div key={s.sessionId} className="flex items-center justify-between gap-3 py-3">
                  <div className="min-w-0">
                    <p className="truncate text-[14px] font-medium">{s.deviceLabel}</p>
                    <p className="text-[12px] text-text-secondary tabular-nums">
                      Last active {new Date(s.lastActiveAt).toLocaleString('en-IN')}
                    </p>
                  </div>
                  <Button
                    size="sm"
                    variant="danger"
                    loading={sessionBusyId === s.sessionId}
                    onClick={() => revokeCustomerSession(s.sessionId)}
                  >
                    Terminate
                  </Button>
                </div>
              ))}
            </div>
          )}
          {customerSessions.length > 0 && (
            <Button
              variant="danger"
              loading={sessionBusyId === 'ALL'}
              className="w-full"
              onClick={logoutCustomerAll}
            >
              Sign out customer from all devices
            </Button>
          )}
        </div>
      </Sheet>
    </div>
  );
}
