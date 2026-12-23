# Button

Use `frontend/src/components/buttons/Button.tsx` for actions and button-styled navigation.

```tsx
import Button from "../components/buttons/Button.tsx";
import {Link} from "react-router-dom";
import {Settings} from "lucide-react";

<Button label="Save" onClick={save} />
<Button type="submit" label="Submit" variant="outline" />
<Button icon={Settings} label="Settings" iconOnly size="sm" />
<Button asChild label="Profile" variant="quiet">
    <Link to="/profile" />
</Button>
```

- `label` is required. With `iconOnly`, provide an icon; the label is visually hidden but remains available to screen readers.
- `icon` is an optional Lucide icon component. `size` is `sm`, `md` (default), or `lg`.
- `variant` is `transparent` (default), `outline`, `quiet` (grey background), or `activeQuiet` (amber background for an active selection). `className` adds styling.
- Actions render a native button, defaulting to `type="button"`; native button props such as `onClick`, `disabled`, and `type` are supported.
- Use `asChild` with a single link for navigation. The child receives the button's styles and generated icon/label, replacing any existing child content. Put link-specific props and handlers on the link; `disabled` is not supported on links.
