import * as React from "react"
import { toast } from "sonner"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { Checkbox } from "@/components/ui/checkbox"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Separator } from "@/components/ui/separator"
import {
  DEFAULT_STORE_SETTINGS,
  type PosStoreSettings,
  type RoundingMode,
  type SyncInterval,
  type TaxMode,
} from "@/lib/pos-settings"
import {
  CloudIcon,
  PercentIcon,
  ReceiptTextIcon,
  RotateCcwIcon,
  SaveIcon,
  StoreIcon,
} from "lucide-react"

export function PosSettingsView({
  settings,
  onSaveSettings,
}: {
  settings: PosStoreSettings
  onSaveSettings: (next: PosStoreSettings) => void
}) {
  const [draft, setDraft] = React.useState<PosStoreSettings>(settings)

  React.useEffect(() => {
    setDraft(settings)
  }, [settings])

  const handleSave = () => {
    if (!draft.storeName.trim()) {
      toast.error("Nama toko wajib diisi")
      return
    }
    onSaveSettings({
      ...draft,
      storeName: draft.storeName.trim(),
      branchName: draft.branchName.trim(),
      address: draft.address.trim(),
      phone: draft.phone.trim(),
      taxId: draft.taxId.trim(),
      receiptFooter: draft.receiptFooter.trim(),
      syncEndpoint: draft.syncEndpoint.trim(),
    })
    toast.success("Pengaturan toko berhasil disimpan")
  }

  const handleReset = () => {
    setDraft(DEFAULT_STORE_SETTINGS)
    onSaveSettings(DEFAULT_STORE_SETTINGS)
    toast.info("Pengaturan dikembalikan ke bawaan (default)")
  }

  const sampleSubtotal = 46000
  const sampleTax = draft.taxEnabled
    ? draft.taxMode === "exclusive"
      ? Math.round((sampleSubtotal * draft.taxRate) / 100)
      : Math.round(
          sampleSubtotal - sampleSubtotal / (1 + draft.taxRate / 100)
        )
    : 0
  const sampleTotal =
    draft.taxEnabled && draft.taxMode === "exclusive"
      ? sampleSubtotal + sampleTax
      : sampleSubtotal

  return (
    <div className="grid grid-cols-1 gap-4 px-4 lg:grid-cols-12 lg:px-6">
      {/* Kolom Kiri: Form Pengaturan */}
      <div className="space-y-4 lg:col-span-7">
        {/* Profil Toko */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <StoreIcon className="size-4 text-primary" />
              Profil Toko & Header Struk
            </CardTitle>
            <CardDescription>
              Informasi identitas toko yang dicetak pada struk dan laporan
            </CardDescription>
          </CardHeader>
          <CardContent className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="store-name">Nama Toko</Label>
              <Input
                id="store-name"
                value={draft.storeName}
                onChange={(e) =>
                  setDraft((prev) => ({ ...prev, storeName: e.target.value }))
                }
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="branch-name">Cabang / Outlet</Label>
              <Input
                id="branch-name"
                value={draft.branchName}
                onChange={(e) =>
                  setDraft((prev) => ({ ...prev, branchName: e.target.value }))
                }
              />
            </div>
            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="store-address">Alamat Lengkap</Label>
              <Input
                id="store-address"
                value={draft.address}
                onChange={(e) =>
                  setDraft((prev) => ({ ...prev, address: e.target.value }))
                }
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="store-phone">Telepon / WhatsApp</Label>
              <Input
                id="store-phone"
                value={draft.phone}
                onChange={(e) =>
                  setDraft((prev) => ({ ...prev, phone: e.target.value }))
                }
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="store-taxid">NPWP (Opsional)</Label>
              <Input
                id="store-taxid"
                value={draft.taxId}
                onChange={(e) =>
                  setDraft((prev) => ({ ...prev, taxId: e.target.value }))
                }
                placeholder="00.000.000.0-000.000"
              />
            </div>
            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="receipt-footer">Pesan Footer Struk</Label>
              <Input
                id="receipt-footer"
                value={draft.receiptFooter}
                onChange={(e) =>
                  setDraft((prev) => ({
                    ...prev,
                    receiptFooter: e.target.value,
                  }))
                }
              />
            </div>
          </CardContent>
        </Card>

        {/* Pajak, Pembulatan & Operasional Kasir */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <PercentIcon className="size-4 text-primary" />
              Pajak, Pembulatan & Aturan Kasir
            </CardTitle>
            <CardDescription>
              Atur tarif PPN default, pembulatan nominal, dan kebijakan stok
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div className="space-y-1.5">
                <Label htmlFor="tax-rate">Tarif Pajak (%)</Label>
                <Input
                  id="tax-rate"
                  type="number"
                  min={0}
                  max={100}
                  value={draft.taxRate}
                  onChange={(e) =>
                    setDraft((prev) => ({
                      ...prev,
                      taxRate: Math.max(0, Number(e.target.value) || 0),
                    }))
                  }
                />
              </div>
              <div className="space-y-1.5">
                <Label>Mode Pajak</Label>
                <Select
                  value={draft.taxMode}
                  onValueChange={(v) => {
                    if (v === "exclusive" || v === "inclusive") {
                      setDraft((prev) => ({ ...prev, taxMode: v as TaxMode }))
                    }
                  }}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="exclusive">
                      Eksklusif (+ ke Total)
                    </SelectItem>
                    <SelectItem value="inclusive">
                      Inklusif (Termasuk Harga)
                    </SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label>Pembulatan Total</Label>
                <Select
                  value={draft.roundingMode}
                  onValueChange={(v) => {
                    if (
                      v === "none" ||
                      v === "100" ||
                      v === "500" ||
                      v === "1000"
                    ) {
                      setDraft((prev) => ({
                        ...prev,
                        roundingMode: v as RoundingMode,
                      }))
                    }
                  }}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">Tanpa Pembulatan</SelectItem>
                    <SelectItem value="100">Kelipatan Rp 100</SelectItem>
                    <SelectItem value="500">Kelipatan Rp 500</SelectItem>
                    <SelectItem value="1000">Kelipatan Rp 1.000</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            <Separator />

            <div className="space-y-2.5 text-sm">
              <label className="flex cursor-pointer items-center gap-2.5">
                <Checkbox
                  checked={draft.taxEnabled}
                  onCheckedChange={(c) =>
                    setDraft((prev) => ({ ...prev, taxEnabled: Boolean(c) }))
                  }
                />
                <span>Aktifkan pajak PPN secara otomatis di Kasir</span>
              </label>
              <label className="flex cursor-pointer items-center gap-2.5">
                <Checkbox
                  checked={draft.allowOverstock}
                  onCheckedChange={(c) =>
                    setDraft((prev) => ({
                      ...prev,
                      allowOverstock: Boolean(c),
                    }))
                  }
                />
                <span>
                  Izinkan overstock saat jumlah melebihi stok (stok menjadi
                  minus)
                </span>
              </label>
              <label className="flex cursor-pointer items-center gap-2.5">
                <Checkbox
                  checked={draft.autoPrintReceipt}
                  onCheckedChange={(c) =>
                    setDraft((prev) => ({
                      ...prev,
                      autoPrintReceipt: Boolean(c),
                    }))
                  }
                />
                <span>Cetak struk otomatis setelah transaksi selesai</span>
              </label>
              <label className="flex cursor-pointer items-center gap-2.5">
                <Checkbox
                  checked={draft.autoOpenDrawer}
                  onCheckedChange={(c) =>
                    setDraft((prev) => ({
                      ...prev,
                      autoOpenDrawer: Boolean(c),
                    }))
                  }
                />
                <span>Buka laci kas otomatis untuk pembayaran tunai</span>
              </label>
            </div>
          </CardContent>
        </Card>

        {/* Preferensi Sinkronisasi */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <CloudIcon className="size-4 text-primary" />
              Konfigurasi Sinkronisasi Cloud
            </CardTitle>
            <CardDescription>
              Pengaturan server tujuan dan interval unggah otomatis
            </CardDescription>
          </CardHeader>
          <CardContent className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="sync-endpoint">URL Endpoint Sync</Label>
              <Input
                id="sync-endpoint"
                value={draft.syncEndpoint}
                onChange={(e) =>
                  setDraft((prev) => ({
                    ...prev,
                    syncEndpoint: e.target.value,
                  }))
                }
                className="font-mono text-xs"
              />
            </div>
            <div className="space-y-1.5">
              <Label>Interval Auto-Sync</Label>
              <Select
                value={draft.syncInterval}
                onValueChange={(v) => {
                  if (v === "1m" || v === "5m" || v === "manual") {
                    setDraft((prev) => ({
                      ...prev,
                      syncInterval: v as SyncInterval,
                    }))
                  }
                }}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="1m">Setiap 1 menit</SelectItem>
                  <SelectItem value="5m">Setiap 5 menit</SelectItem>
                  <SelectItem value="manual">Manual saja</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Kolom Kanan: Preview Struk & Aksi Simpan */}
      <div className="space-y-4 lg:col-span-5">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0">
            <div>
              <CardTitle className="flex items-center gap-2 text-base">
                <ReceiptTextIcon className="size-4 text-primary" />
                Pratinjau Struk Thermal
              </CardTitle>
              <CardDescription>
                Simulasi tampilan cetak struk 58mm/80mm
              </CardDescription>
            </div>
            <Badge variant="outline">ESC/POS</Badge>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="mx-auto max-w-xs rounded-lg border bg-background p-4 font-mono text-xs shadow-xs">
              <div className="space-y-0.5 text-center">
                <div className="text-sm font-bold">
                  {draft.storeName || "Nama Toko"}
                </div>
                {draft.branchName && <div>{draft.branchName}</div>}
                {draft.address && (
                  <div className="text-[11px] text-muted-foreground">
                    {draft.address}
                  </div>
                )}
                {draft.phone && (
                  <div className="text-[11px] text-muted-foreground">
                    Telp: {draft.phone}
                  </div>
                )}
                {draft.taxId && (
                  <div className="text-[11px] text-muted-foreground">
                    NPWP: {draft.taxId}
                  </div>
                )}
              </div>

              <div className="my-2.5 border-t border-dashed" />
              <div className="flex justify-between text-[11px] text-muted-foreground">
                <span>INV-20261214-0001</span>
                <span>22:12</span>
              </div>
              <div className="text-[11px] text-muted-foreground">
                Kasir: Kasir Utama
              </div>
              <div className="my-2.5 border-t border-dashed" />

              <div className="space-y-1.5">
                <div className="flex justify-between">
                  <span>Kopi Susu Gula Aren x1</span>
                  <span>22.000</span>
                </div>
                <div className="flex justify-between">
                  <span>Croissant Butter x1</span>
                  <span>24.000</span>
                </div>
              </div>

              <div className="my-2.5 border-t border-dashed" />
              <div className="space-y-1">
                <div className="flex justify-between">
                  <span>Subtotal</span>
                  <span>{sampleSubtotal.toLocaleString("id-ID")}</span>
                </div>
                {draft.taxEnabled && (
                  <div className="flex justify-between">
                    <span>
                      PPN ({draft.taxRate}%{" "}
                      {draft.taxMode === "inclusive" ? "Incl." : "Excl."})
                    </span>
                    <span>{sampleTax.toLocaleString("id-ID")}</span>
                  </div>
                )}
                <div className="flex justify-between text-sm font-bold">
                  <span>TOTAL</span>
                  <span>Rp {sampleTotal.toLocaleString("id-ID")}</span>
                </div>
              </div>

              <div className="my-2.5 border-t border-dashed" />
              <div className="text-center text-[11px] text-muted-foreground">
                {draft.receiptFooter || "Terima kasih!"}
              </div>
            </div>

            <div className="flex flex-col gap-2 sm:flex-row">
              <Button
                type="button"
                variant="outline"
                className="flex-1"
                onClick={handleReset}
              >
                <RotateCcwIcon className="size-4" />
                Reset Default
              </Button>
              <Button type="button" className="flex-1" onClick={handleSave}>
                <SaveIcon className="size-4" />
                Simpan Pengaturan
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
