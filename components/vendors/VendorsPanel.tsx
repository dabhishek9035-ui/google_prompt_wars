"use client";

import { useState } from "react";
import { Building2, HelpCircle, Pencil, Plus, Trash2 } from "lucide-react";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card, CardHeader } from "@/components/ui/Card";
import { Field, Input, Select, Textarea } from "@/components/ui/Field";
import { Modal } from "@/components/ui/Modal";
import { usePlan } from "@/components/providers/PlanProvider";
import { formatMoney, majorToMinor, minorToMajor } from "@/lib/currencies";
import { VENDOR_STATUS_LABELS } from "@/lib/constants";
import type { VendorItem, VendorStatus } from "@/lib/types";

export function VendorsPanel() {
  const { plan, addVendor, deleteVendor } = usePlan();
  const [newType, setNewType] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);

  const editing = plan.vendors.find((v) => v.id === editingId) ?? null;
  const existingTypes = Array.from(new Set(plan.vendors.map((v) => v.serviceType)));

  const addNew = () => {
    const type = newType.trim();
    if (type) {
      addVendor(type);
      setNewType("");
    }
  };

  return (
    <div className="grid gap-5">
      <Card>
        <CardHeader
          title="Vendors & services"
          subtitle="Generic service categories with real contacts you add. GatherWise never invents suppliers or prices."
          icon={<Building2 aria-hidden className="h-5 w-5" />}
        />
        <div className="flex flex-wrap items-center gap-2 border-b border-ivory-200 px-5 py-3.5">
          <label className="sr-only" htmlFor="new-vendor-type">
            New vendor service type
          </label>
          <Input
            id="new-vendor-type"
            value={newType}
            onChange={(e) => setNewType(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") addNew();
            }}
            placeholder="Add a service (e.g. Mehendi artist)"
            maxLength={80}
            className="max-w-xs"
          />
          <Button variant="secondary" size="sm" onClick={addNew}>
            <Plus aria-hidden className="h-4 w-4" />
            Add service
          </Button>
        </div>

        <ul className="grid gap-4 p-5 sm:grid-cols-2">
          {plan.vendors.length === 0 && (
            <li className="col-span-full py-6 text-center text-sm text-plum-500">
              No vendor categories yet — add the first service above.
            </li>
          )}
          {plan.vendors.map((vendor) => (
            <VendorCard
              key={vendor.id}
              vendor={vendor}
              currency={plan.brief.currency}
              onEdit={() => setEditingId(vendor.id)}
              onDelete={() => deleteVendor(vendor.id)}
            />
          ))}
        </ul>
      </Card>

      <VendorEditModal
        vendor={editing}
        currency={plan.brief.currency}
        knownTypes={existingTypes}
        onClose={() => setEditingId(null)}
      />
    </div>
  );
}

function VendorCard({
  vendor,
  currency,
  onEdit,
  onDelete,
}: {
  vendor: VendorItem;
  currency: string;
  onEdit: () => void;
  onDelete: () => void;
}) {
  const [confirming, setConfirming] = useState(false);
  const statusTone: Record<VendorStatus, "neutral" | "info" | "warning" | "success" | "danger"> = {
    not_started: "neutral",
    researching: "neutral",
    contacted: "info",
    quoted: "warning",
    booked: "success",
    declined: "danger",
  };

  return (
    <li className="rounded-xl border border-ivory-200 p-4">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="font-medium text-plum-900">{vendor.serviceType}</p>
          <p className="mt-0.5 text-sm text-plum-500">
            {vendor.providerName || "No supplier shortlisted yet"}
          </p>
        </div>
        <Badge tone={statusTone[vendor.status]}>{VENDOR_STATUS_LABELS[vendor.status]}</Badge>
      </div>

      {vendor.quotedAmountMinor != null && (
        <p className="mt-2 text-sm text-plum-700">
          Quote: <strong>{formatMoney(vendor.quotedAmountMinor, currency)}</strong>
          <span className="ml-1 text-xs text-plum-400">(as told by supplier — verify in writing)</span>
        </p>
      )}
      {vendor.contact && <p className="mt-1 text-sm text-plum-600">Contact: {vendor.contact}</p>}
      {vendor.notes && <p className="mt-1 text-sm text-plum-600">Notes: {vendor.notes}</p>}

      {vendor.screeningQuestions.length > 0 && (
        <details className="mt-3 rounded-lg bg-ivory-100 px-3 py-2">
          <summary className="flex cursor-pointer items-center gap-1.5 text-sm font-medium text-plum-700">
            <HelpCircle aria-hidden className="h-4 w-4" />
            {vendor.screeningQuestions.length} question{vendor.screeningQuestions.length === 1 ? "" : "s"} to ask
          </summary>
          <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-plum-700">
            {vendor.screeningQuestions.map((q, i) => (
              <li key={i}>{q}</li>
            ))}
          </ul>
        </details>
      )}

      <div className="mt-3 flex items-center justify-end gap-1.5">
        {confirming ? (
          <>
            <button
              type="button"
              onClick={onDelete}
              className="rounded bg-wine-700 px-2 py-1 text-xs font-medium text-white hover:bg-wine-600"
            >
              Delete
            </button>
            <button
              type="button"
              onClick={() => setConfirming(false)}
              className="rounded px-1.5 py-1 text-xs text-plum-500 hover:bg-ivory-100"
            >
              Keep
            </button>
          </>
        ) : (
          <>
            <button
              type="button"
              onClick={onEdit}
              aria-label={`Edit ${vendor.serviceType}`}
              className="rounded p-1.5 text-plum-400 hover:bg-ivory-100 hover:text-plum-900"
            >
              <Pencil aria-hidden className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => setConfirming(true)}
              aria-label={`Delete ${vendor.serviceType}`}
              className="rounded p-1.5 text-plum-300 hover:bg-wine-100 hover:text-wine-700"
            >
              <Trash2 aria-hidden className="h-4 w-4" />
            </button>
          </>
        )}
      </div>
    </li>
  );
}

function VendorEditModal({
  vendor,
  currency,
  knownTypes,
  onClose,
}: {
  vendor: VendorItem | null;
  currency: string;
  knownTypes: string[];
  onClose: () => void;
}) {
  if (!vendor) {
    return (
      <Modal open={false} onClose={onClose} title="Edit vendor">
        <span />
      </Modal>
    );
  }
  // Keying by vendor id gives each edit session its own fresh form state.
  return (
    <VendorEditForm
      key={vendor.id}
      vendor={vendor}
      currency={currency}
      knownTypes={knownTypes}
      onClose={onClose}
    />
  );
}

function VendorEditForm({
  vendor,
  currency,
  knownTypes,
  onClose,
}: {
  vendor: VendorItem;
  currency: string;
  knownTypes: string[];
  onClose: () => void;
}) {
  const { updateVendor } = usePlan();
  const [form, setForm] = useState({
    serviceType: vendor.serviceType,
    providerName: vendor.providerName,
    contact: vendor.contact,
    quoted: vendor.quotedAmountMinor != null ? String(minorToMajor(vendor.quotedAmountMinor, currency)) : "",
    status: vendor.status,
    notes: vendor.notes,
  });

  const save = () => {
    const quoted = Number(form.quoted);
    updateVendor(vendor.id, {
      serviceType: form.serviceType.trim() || vendor.serviceType,
      providerName: form.providerName.trim(),
      contact: form.contact.trim(),
      quotedAmountMinor:
        form.quoted.trim() && Number.isFinite(quoted) && quoted >= 0 ? majorToMinor(quoted, currency) : undefined,
      status: form.status,
      notes: form.notes.trim(),
    });
    onClose();
  };

  return (
    <Modal
      open
      onClose={onClose}
      title={`Edit ${vendor.serviceType}`}
      footer={
        <>
          <Button variant="secondary" size="sm" onClick={onClose}>
            Cancel
          </Button>
          <Button size="sm" onClick={save}>
            Save
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <Field label="Service type">
          {({ id }) => (
            <Input
              id={id}
              value={form.serviceType}
              onChange={(e) => setForm({ ...form, serviceType: e.target.value })}
              maxLength={80}
              list="vendor-types"
            />
          )}
        </Field>
        <datalist id="vendor-types">
          {knownTypes.map((t) => (
            <option key={t} value={t} />
          ))}
        </datalist>
        <Field label="Supplier / prospective name" hint="Only real contacts you've found — leave blank while researching.">
          {({ id }) => (
            <Input
              id={id}
              value={form.providerName}
              onChange={(e) => setForm({ ...form, providerName: e.target.value })}
              maxLength={160}
            />
          )}
        </Field>
        <Field label="Contact (phone / email / link)" optional>
          {({ id }) => (
            <Input
              id={id}
              value={form.contact}
              onChange={(e) => setForm({ ...form, contact: e.target.value })}
              maxLength={300}
            />
          )}
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Quoted amount" optional>
            {({ id }) => (
              <Input
                id={id}
                type="number"
                min={0}
                step="any"
                value={form.quoted}
                onChange={(e) => setForm({ ...form, quoted: e.target.value })}
              />
            )}
          </Field>
          <Field label="Booking status">
            {({ id }) => (
              <Select
                id={id}
                value={form.status}
                onChange={(e) => setForm({ ...form, status: e.target.value as VendorStatus })}
              >
                {Object.entries(VENDOR_STATUS_LABELS).map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </Select>
            )}
          </Field>
        </div>
        <Field label="Notes & follow-ups" optional>
          {({ id }) => (
            <Textarea
              id={id}
              value={form.notes}
              onChange={(e) => setForm({ ...form, notes: e.target.value })}
              maxLength={1000}
            />
          )}
        </Field>
        {vendor.screeningQuestions.length > 0 && (
          <div className="rounded-lg bg-ivory-100 p-3">
            <p className="text-sm font-medium text-plum-700">Questions to ask this supplier:</p>
            <ul className="mt-1.5 list-disc space-y-1 pl-5 text-sm text-plum-600">
              {vendor.screeningQuestions.map((q, i) => (
                <li key={i}>{q}</li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </Modal>
  );
}
