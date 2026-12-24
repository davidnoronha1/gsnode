import { Flex, Text } from "@radix-ui/themes";
import type { ComponentChildren } from "preact";

/** A form control with its label above it. */
export function Field({ label, title, children }: { label: string; title?: string; children: ComponentChildren }) {
  return (
    <Flex asChild direction="column" gap="1">
      <label title={title}>
        <Text size="1" color="gray" truncate>
          {label}
        </Text>
        {children}
      </label>
    </Flex>
  );
}
