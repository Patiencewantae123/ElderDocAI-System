import React, { useEffect, useState } from "react";
import { Pill, Plus, Pencil, Trash2 } from "lucide-react";
import {
  getUserMedications,
  saveMedication,
  updateMedication,
  deleteMedication,
} from "../../services/ragApi";
import {
  Button,
  Card,
  EmptyState,
  ErrorState,
  LoadingState,
  StatusBadge,
} from "../ui";

const EMPTY_FORM = { medicine_name: "", dosage: "", time: "", frequency: "" };

export default function MedicationManager({ lang }) {
  const [medications, setMedications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [feedback, setFeedback] = useState(null);

  const userId = Number(localStorage.getItem("user_id"));
  const hasUser = Number.isInteger(userId) && userId > 0;

  const t = {
    ko: {
      addBtn: "약 추가",
      edit: "수정",
      delete: "삭제",
      cancel: "취소",
      save: "저장",
      saving: "저장 중…",
      deleting: "삭제 중…",
      confirmDelete: "삭제",
      addTitle: "약 추가",
      editTitle: "약 정보 수정",
      nameLabel: "약 이름",
      namePlaceholder: "예: 아스피린",
      dosageLabel: "용량",
      dosagePlaceholder: "예: 100mg",
      timeLabel: "복용 시간",
      freqLabel: "복용 빈도",
      freqPlaceholder: "예: 하루 1회",
      notSpecified: "미지정",
      emptyTitle: "등록된 복용 약이 없습니다",
      emptyDesc: "복용 중인 약을 추가해 보세요.",
      loading: "불러오는 중…",
      loadError: "복용 약 정보를 불러올 수 없습니다.",
      retry: "다시 시도",
      saveError: "저장에 실패했습니다. 다시 시도해 주세요.",
      deleteError: "삭제에 실패했습니다. 다시 시도해 주세요.",
      nameRequired: "약 이름을 입력해 주세요.",
      savedMsg: "약 정보가 저장되었습니다.",
      deletedMsg: "약이 삭제되었습니다.",
      deleteConfirmText: "정말 삭제하시겠습니까?",
      profileNeededTitle: "프로필을 먼저 등록해 주세요",
      profileNeededDesc: "복용 약을 관리하려면 대시보드에서 프로필을 등록해 주세요.",
    },
    en: {
      addBtn: "Add Medication",
      edit: "Edit",
      delete: "Delete",
      cancel: "Cancel",
      save: "Save",
      saving: "Saving…",
      deleting: "Deleting…",
      confirmDelete: "Delete",
      addTitle: "Add Medication",
      editTitle: "Edit Medication",
      nameLabel: "Medication name",
      namePlaceholder: "e.g., Aspirin",
      dosageLabel: "Dosage",
      dosagePlaceholder: "e.g., 100 mg",
      timeLabel: "Time",
      freqLabel: "Frequency",
      freqPlaceholder: "e.g., once daily",
      notSpecified: "Not specified",
      emptyTitle: "No medications yet",
      emptyDesc: "Add the medications you take.",
      loading: "Loading…",
      loadError: "Unable to load medications.",
      retry: "Retry",
      saveError: "Failed to save. Please try again.",
      deleteError: "Failed to delete. Please try again.",
      nameRequired: "Please enter a medication name.",
      savedMsg: "Medication saved.",
      deletedMsg: "Medication deleted.",
      deleteConfirmText: "Are you sure you want to delete",
      profileNeededTitle: "Set up your profile first",
      profileNeededDesc: "Set up your profile from the Dashboard to manage medications.",
    },
  };

  const activeT = t[lang] || t.en;

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await getUserMedications(userId);
      setMedications(Array.isArray(data) ? data : []);
    } catch (err) {
      console.error(err);
      setError(activeT.loadError);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (hasUser) {
      load();
    } else {
      setLoading(false);
    }
  }, []);

  const openAdd = () => {
    setEditing(null);
    setForm(EMPTY_FORM);
    setFeedback(null);
    setFormOpen(true);
  };

  const openEdit = (med) => {
    setEditing(med);
    setForm({
      medicine_name: med.medicine_name || "",
      dosage: med.dosage || "",
      time: med.time || "",
      frequency: med.frequency || "",
    });
    setFeedback(null);
    setFormOpen(true);
  };

  const closeForm = () => {
    setFormOpen(false);
    setEditing(null);
  };

  const setField = (field, value) =>
    setForm((prev) => ({ ...prev, [field]: value }));

  const submit = async () => {
    const name = form.medicine_name.trim();
    if (!name) {
      setFeedback({ type: "error", text: activeT.nameRequired });
      return;
    }
    setSaving(true);
    setFeedback(null);
    try {
      if (editing) {
        const payload = {};
        if (name !== (editing.medicine_name || "")) payload.medicine_name = name;
        const dose = form.dosage.trim();
        if (dose !== (editing.dosage || "")) payload.dosage = dose || null;
        const time = form.time.trim();
        if (time !== (editing.time || "")) payload.time = time || null;
        const freq = form.frequency.trim();
        if (freq !== (editing.frequency || "")) payload.frequency = freq || null;
        await updateMedication(editing.id, payload);
      } else {
        await saveMedication({
          user_id: userId,
          medicine_name: name,
          dosage: form.dosage.trim() || null,
          time: form.time.trim() || null,
          frequency: form.frequency.trim() || null,
        });
      }
      setFeedback({ type: "success", text: activeT.savedMsg });
      setFormOpen(false);
      setEditing(null);
      await load();
    } catch (err) {
      console.error(err);
      setFeedback({ type: "error", text: activeT.saveError });
    } finally {
      setSaving(false);
    }
  };

  const confirmDelete = (med) => {
    setDeleteTarget(med);
    setFeedback(null);
  };

  const cancelDelete = () => setDeleteTarget(null);

  const doDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    setFeedback(null);
    try {
      await deleteMedication(deleteTarget.id);
      setFeedback({ type: "success", text: activeT.deletedMsg });
      setDeleteTarget(null);
      await load();
    } catch (err) {
      console.error(err);
      setFeedback({ type: "error", text: activeT.deleteError });
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="med-manager">
      {feedback && (
        <div className="med-feedback" role="status">
          <StatusBadge variant={feedback.type === "error" ? "danger" : "success"}>
            {feedback.text}
          </StatusBadge>
        </div>
      )}

      {!hasUser && (
        <EmptyState
          icon={<Pill size={32} aria-hidden="true" />}
          title={activeT.profileNeededTitle}
          description={activeT.profileNeededDesc}
        />
      )}

      {hasUser && deleteTarget && (
        <Card>
          <div className="med-confirm">
            <p className="med-confirm__text">
              {activeT.deleteConfirmText}{" "}
              <span className="med-confirm__name">{deleteTarget.medicine_name}</span>?
            </p>
            <div className="med-confirm__actions">
              <Button variant="outline" onClick={cancelDelete} disabled={deleting}>
                {activeT.cancel}
              </Button>
              <Button variant="danger" onClick={doDelete} disabled={deleting}>
                {deleting ? activeT.deleting : activeT.confirmDelete}
              </Button>
            </div>
          </div>
        </Card>
      )}

      {hasUser && formOpen && !deleteTarget && (
        <Card title={editing ? activeT.editTitle : activeT.addTitle}>
          <form
            className="med-form"
            onSubmit={(e) => {
              e.preventDefault();
              submit();
            }}
            noValidate
          >
            <div className="med-form__field">
              <label className="med-form__label" htmlFor="med-name">
                {activeT.nameLabel} <span className="med-required">*</span>
              </label>
              <input
                id="med-name"
                className="med-form__input"
                type="text"
                value={form.medicine_name}
                onChange={(e) => setField("medicine_name", e.target.value)}
                placeholder={activeT.namePlaceholder}
                aria-required="true"
              />
            </div>

            <div className="med-form__field">
              <label className="med-form__label" htmlFor="med-dosage">
                {activeT.dosageLabel}
              </label>
              <input
                id="med-dosage"
                className="med-form__input"
                type="text"
                value={form.dosage}
                onChange={(e) => setField("dosage", e.target.value)}
                placeholder={activeT.dosagePlaceholder}
              />
            </div>

            <div className="med-form__field">
              <label className="med-form__label" htmlFor="med-time">
                {activeT.timeLabel}
              </label>
              <input
                id="med-time"
                className="med-form__input"
                type="time"
                value={form.time}
                onChange={(e) => setField("time", e.target.value)}
              />
            </div>

            <div className="med-form__field">
              <label className="med-form__label" htmlFor="med-frequency">
                {activeT.freqLabel}
              </label>
              <input
                id="med-frequency"
                className="med-form__input"
                type="text"
                value={form.frequency}
                onChange={(e) => setField("frequency", e.target.value)}
                placeholder={activeT.freqPlaceholder}
              />
            </div>

            <div className="med-form__actions">
              <Button variant="ghost" type="button" onClick={closeForm} disabled={saving}>
                {activeT.cancel}
              </Button>
              <Button variant="primary" type="submit" disabled={saving}>
                {saving ? activeT.saving : activeT.save}
              </Button>
            </div>
          </form>
        </Card>
      )}

      {hasUser && !formOpen && !deleteTarget && (
        <>
          <div className="med-toolbar">
            <Button variant="primary" onClick={openAdd}>
              <Plus size={18} aria-hidden="true" />
              {activeT.addBtn}
            </Button>
          </div>

          {loading ? (
            <LoadingState label={activeT.loading} />
          ) : error ? (
            <ErrorState
              title={error}
              onRetry={load}
              retryLabel={activeT.retry}
            />
          ) : medications.length === 0 ? (
            <EmptyState
              icon={<Pill size={32} aria-hidden="true" />}
              title={activeT.emptyTitle}
              description={activeT.emptyDesc}
            />
          ) : (
            <div className="med-list">
              {medications.map((med) => (
                <div key={med.id} className="med-item">
                  <div className="med-item__info">
                    <div className="med-item__name">{med.medicine_name}</div>
                    <div className="med-item__meta">
                      <span className="med-meta-item">
                        {activeT.dosageLabel}: {med.dosage || activeT.notSpecified}
                      </span>
                      <span className="med-meta-item">
                        {activeT.timeLabel}: {med.time || activeT.notSpecified}
                      </span>
                      <span className="med-meta-item">
                        {activeT.freqLabel}: {med.frequency || activeT.notSpecified}
                      </span>
                    </div>
                  </div>
                  <div className="med-item__actions">
                    <Button variant="outline" onClick={() => openEdit(med)}>
                      <Pencil size={16} aria-hidden="true" />
                      {activeT.edit}
                    </Button>
                    <Button variant="danger" onClick={() => confirmDelete(med)}>
                      <Trash2 size={16} aria-hidden="true" />
                      {activeT.delete}
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
}