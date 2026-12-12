import type { Message } from "web/application";
import { t } from "../../localization";
import type { TextKey, TextParams } from "../../localization";

// A message's key names a text of this app (arch-txt-02): `key satisfies TextKey` fails typecheck when the text is
// missing, `t()` refuses a placeholder without a value.
export const errorText = ({ key, params }: Message): string =>
  t(key satisfies TextKey, params as TextParams);
