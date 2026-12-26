import * as Yup from "yup";
import { Formik, FormikHelpers } from "formik";
import ImageCropInput from "./components/ImageCropInput";
import InputField from "./components/InputField";
import SelectInput from "./components/SelectInput";
import SwitchComponent from "./components/SwitchComponent";
import EnumInput from "./components/EnumInput";
import ListInput, { type ListColumn } from "./components/ListInput";
import ColorInput from "./components/ColorInput";
import MarkdownInput from "./components/MarkdownInput";
import OptionsInput from "./components/OptionsInput";
import { printLog } from "../../../utils";
import { useEffect } from "react";

type InputType =
  | "text"
  | "number"
  | "email"
  | "password"
  | "textarea"
  | "image"
  | "radio"
  | "checkbox"
  | "datetime-local"
  | "date"
  | "select"
  | "switch"
  | "view"
  | "gap"
  | "enum"
  | "list"
  | "color"
  | "markdown"
  | "options";

export interface FormItem {
  fieldName: string;
  inputType: InputType;
  label: string;
  placeholder?: string;
  options?: { value: any; label: string }[];
  onChange?: (e: any, setValues: (newValues: any) => any, values: any) => void;
  imageAspectRatio?: number;
  className?: string;
  yupSchema?: Yup.Schema<any>;
  loadValue?: (values: any) => any;
  onSelectSearchChange?: (text: any, setValues: (newValues: any) => any, values: any) => void;
  selectSearchValue?: string;
  hidden?: (values: any) => boolean;
  containerClassName?: string;
  /** inputType "view": custom content; may update the form (e.g. apply a colour palette) */
  customView?: (values: any, setValues: (newValues: any) => void) => React.ReactNode;
  props?: { [key: string]: any };
  required?: boolean;
  /** plain-language hint shown under the field (what it changes, where it appears) */
  help?: string;
  /** "list": columns of each row (omit for a list of plain text lines) */
  listColumns?: ListColumn[];
  /** "list": label of the add button */
  addLabel?: string;
}

export type FormikSubmitOptions = FormikHelpers<any>;

export interface FormBuilderProps {
  value: any;
  className?: string;
  onSubmit: (values: { [key: string]: any }, otherOptions?: FormikSubmitOptions) => void;
  SubmitButton?: ({
    isValid,
    handleSubmit,
  }: {
    isValid: boolean;
    handleSubmit: () => void;
  }) => React.ReactNode;
  design: FormItem[];
  getValues?: (values: any) => any;
  showSubmitButton?: boolean;
  validationSchema?: Yup.Schema<any>;
  onChange?: (values: any) => void;
}

const FormBuilder = ({
  value,
  design,
  className,
  onSubmit,
  SubmitButton,
  getValues,
  showSubmitButton = true,
  validationSchema,
  onChange,
}: FormBuilderProps) => {
  /** Field names the Yup schema marks as required → shown with a red * so nobody has to guess. */
  const requiredFields = (() => {
    const schema = getSchemaSafe();
    if (!schema) return new Set<string>();
    try {
      const fields = (schema.describe() as { fields?: Record<string, { optional?: boolean; tests?: { name?: string }[] }> }).fields ?? {};
      return new Set(Object.entries(fields).filter(([, f]) => f.optional === false || f.tests?.some((t) => t.name === "required")).map(([k]) => k));
    } catch {
      return new Set<string>();
    }
  })();

  function getSchemaSafe() {
    try {
      return getSchema(design);
    } catch {
      return null;
    }
  }

  function getSchema(design: FormBuilderProps["design"]) {
    if (validationSchema) {
      return validationSchema;
    }

    const obj: any = {};
    design.forEach((item) => {
      if (item.yupSchema) {
        obj[item.fieldName] = item.yupSchema;
      }
    });

    return Yup.object().shape(obj);
  }

  return (
    <div>
      <Formik
        initialValues={value}
        onSubmit={(values, otherOptions) => {
          onSubmit(values, otherOptions);
        }}
        validationSchema={getSchema(design)}
        validateOnMount
        enableReinitialize
      >
        {({
          values,
          setValues,
          errors,
          setErrors,
          touched,
          handleChange,
          handleBlur,
          handleSubmit,
          isValid,
        }) => {
          useEffect(() => {
            onChange && onChange(values);
          }, [values]);

          getValues && getValues(values);
          printLog("FormErrors", errors);
          return (
            <form className={`grid py-2 ${className}`}>
              {design.map((item, index) => {
                if (item.hidden && item.hidden(values)) {
                  return;
                }
                const field = renderField(item, index);
                if (!item.help || !field) return field;
                // the hint travels with the field: the wrapper takes the field's grid placement
                return (
                  <div key={index} className={item.containerClassName ?? (item.inputType === "image" || item.inputType === "view" ? item.className : undefined)}>
                    {field}
                    <p className="mt-1 text-xs leading-5 text-zinc-500">{item.help}</p>
                  </div>
                );
              })}

              {showSubmitButton && SubmitButton && (
                <SubmitButton isValid={isValid} handleSubmit={handleSubmit} />
              )}
            </form>
          );

          function renderField(item: FormItem, index: number) {
                switch (item.inputType) {
                  case "list":
                    return (
                      <ListInput
                        key={index}
                        label={item.label}
                        columns={item.listColumns}
                        addLabel={item.addLabel}
                        placeholder={item.placeholder}
                        containerClassName={item.containerClassName}
                        value={values[item.fieldName]}
                        // @ts-ignore
                        error={errors[item.fieldName]}
                        onChange={(v) => setValues({ ...values, [item.fieldName]: v })}
                      />
                    );

                  case "color":
                    return (
                      <ColorInput
                        key={index}
                        label={item.label}
                        containerClassName={item.containerClassName}
                        value={values[item.fieldName]}
                        // @ts-ignore
                        error={errors[item.fieldName]}
                        onChange={(v) => setValues({ ...values, [item.fieldName]: v })}
                      />
                    );

                  case "markdown":
                    return (
                      <MarkdownInput
                        key={index}
                        label={item.label}
                        placeholder={item.placeholder}
                        containerClassName={item.containerClassName}
                        value={values[item.fieldName]}
                        // @ts-ignore
                        error={touched.hasOwnProperty(item.fieldName) && errors[item.fieldName]}
                        onChange={(v) => setValues({ ...values, [item.fieldName]: v })}
                      />
                    );

                  case "options":
                    return (
                      <OptionsInput
                        key={index}
                        label={item.label}
                        containerClassName={item.containerClassName}
                        value={values[item.fieldName]}
                        // @ts-ignore
                        error={errors[item.fieldName]}
                        onChange={(v) => setValues({ ...values, [item.fieldName]: v })}
                        {...item.props}
                      />
                    );

                  case "gap":
                    return <div key={index} />;

                  case "view":
                    return (
                      <div key={index} className={item.className}>
                        {item.customView ? item.customView(values, setValues as any) : null}
                      </div>
                    );

                  case "image":
                    return (
                      <ImageCropInput
                        key={index}
                        name={item.fieldName}
                        aspectRatio={item.imageAspectRatio || 1}
                        className={item.className}
                        value={item.loadValue ? item.loadValue(values) : values[item.fieldName]}
                        //  @ts-ignore
                        error={errors[item.fieldName]}
                        placeHolder={item.placeholder}
                        onChange={(base64) => {
                          if (item.onChange) {
                            item.onChange(base64, setValues as any, values);
                          } else {
                            setValues({ ...values, [item.fieldName]: base64 });
                          }
                        }}
                        {...item.props}
                      />
                    );

                  case "select":
                    return (
                      <SelectInput
                        required={item.required ?? requiredFields.has(item.fieldName)}
                        containerClassName={item.containerClassName}
                        onChange={(selectedValue) => {
                          if (item.onChange) {
                            item.onChange(selectedValue, setValues as any, values);
                          } else {
                            setValues({ ...values, [item.fieldName]: selectedValue });
                          }
                        }}
                        label={item.label}
                        options={item.options!}
                        searchValue={item.selectSearchValue}
                        className={item.className}
                        name={item.fieldName}
                        placeholder={item.placeholder}
                        onSearchChange={(text) => {
                          if (item.onSelectSearchChange) {
                            item.onSelectSearchChange(text, setValues as any, values);
                          }
                        }}
                        error={touched.hasOwnProperty(item.fieldName) && errors[item.fieldName]}
                        handleBlur={handleBlur}
                        value={item.loadValue ? item.loadValue(values) : values[item.fieldName]}
                        key={index}
                        {...item.props}
                      />
                    );

                  case "enum":
                    return (
                      <EnumInput
                        required={item.required ?? requiredFields.has(item.fieldName)}
                        placeholder={item.placeholder}
                        label={item.label}
                        error={touched.hasOwnProperty(item.fieldName) && errors[item.fieldName]}
                        className={item.className}
                        containerClassName={item.containerClassName}
                        onChange={(selectedValue) => {
                          if (item.onChange) {
                            item.onChange(selectedValue, setValues as any, values);
                          } else {
                            setValues({ ...values, [item.fieldName]: selectedValue });
                          }
                        }}
                        options={item.options!}
                        value={item.loadValue ? item.loadValue(values) : values[item.fieldName]}
                        key={index}
                        {...item.props}
                      />
                    );

                  case "switch":
                    return (
                      <SwitchComponent
                        containerClassName={item.containerClassName}
                        onChange={(v) => {
                          setValues({ ...values, [item.fieldName]: v });
                        }}
                        label={item.label}
                        name={item.fieldName}
                        key={index}
                        value={item.loadValue ? item.loadValue(values) : values[item.fieldName]}
                        className={item.className}
                        {...item.props}
                      />
                    );

                  default:
                    return (
                      <InputField
                        required={item.required ?? requiredFields.has(item.fieldName)}
                        containerClassName={item.containerClassName}
                        onChange={(e) => {
                          if (item.onChange) {
                            item.onChange(e, setValues as any, values);
                          } else {
                            handleChange(e);
                          }
                        }}
                        label={item.label}
                        value={item.loadValue ? item.loadValue(values) : values[item.fieldName]}
                        className={item.className}
                        //   @ts-ignore
                        error={touched.hasOwnProperty(item.fieldName) && errors[item.fieldName]}
                        key={index}
                        multiline={item.inputType === "textarea"}
                        name={item.fieldName}
                        onBlur={handleBlur}
                        placeholder={item.placeholder}
                        type={item.inputType}
                        {...item.props}
                      />
                    );
                }
          }
        }}
      </Formik>
    </div>
  );
};

export default FormBuilder;
