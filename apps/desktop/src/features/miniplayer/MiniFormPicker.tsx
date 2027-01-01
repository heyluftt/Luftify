import { t } from "../../i18n";
import type { MiniPlayerForm } from "../../types/tauri";

const FORMS: { form: MiniPlayerForm; label: "miniplayerUi.formBar" | "miniplayerUi.formCard" | "miniplayerUi.formCover" }[] = [
  { form: "bar", label: "miniplayerUi.formBar" },
  { form: "card", label: "miniplayerUi.formCard" },
  { form: "cover", label: "miniplayerUi.formCover" },
];

export function MiniFormPicker({ value, onChange }: { value: MiniPlayerForm; onChange: (form: MiniPlayerForm) => void }) {
  return (
    <div className="mini-forms" role="group" aria-label={t("miniplayerUi.form")}>
      {FORMS.map(({ form, label }) => (
        <button type="button" key={form} aria-pressed={value === form} onClick={() => onChange(form)}>
          <span className="mini-form-sketch" data-form={form} aria-hidden="true"><i /><b /><u /></span>
          {t(label)}
        </button>
      ))}
    </div>
  );
}
