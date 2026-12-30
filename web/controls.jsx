export { Button } from "./ui/button";
export { Input } from "./ui/input";
export { Textarea } from "./ui/textarea";
export { SelectItem as Option } from "./ui/select";
import { Select, SelectContent, SelectValue, SelectTrigger } from "./ui/select";
import { Slider } from "./ui/slider";
export function Choice({ value, onChange, disabled, children, ...props }) {
  return (
    <Select
      value={value}
      disabled={disabled}
      onValueChange={(value) => onChange({ target: { value } })}
    >
      <SelectTrigger size="sm" {...props}>
        <SelectValue />
      </SelectTrigger>
      <SelectContent
        position="popper"
        sideOffset={5}
        align="end"
        collisionPadding={12}
      >
        {children}
      </SelectContent>
    </Select>
  );
}
export function Range({ value, onChange, min, max, step, ...props }) {
  return (
    <Slider
      {...props}
      min={Number(min)}
      max={Number(max)}
      step={Number(step || 1)}
      value={[Number(value)]}
      onValueChange={([value]) =>
        onChange({ target: { value: String(value) } })
      }
    />
  );
}

import { Alert, AlertDescription } from "./ui/alert";
import { CircleAlert, Info } from "lucide-react";
export function Notice({ children, error = false }) {
  return (
    <Alert
      variant={error ? "destructive" : "default"}
      role={error ? "alert" : "status"}
    >
      {error ? <CircleAlert /> : <Info />}
      <AlertDescription>{children}</AlertDescription>
    </Alert>
  );
}
