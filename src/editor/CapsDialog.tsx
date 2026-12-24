import { Button, Callout, Dialog, Flex } from "@radix-ui/themes";

interface CapsDialogProps {
  reason: string;
  /** Names of the elements that would make the connection work, if there are any. */
  converters: string[];
  onInsert: () => void;
  onConnect: () => void;
  onCancel: () => void;
}

export function CapsDialog({ reason, converters, onInsert, onConnect, onCancel }: CapsDialogProps) {
  return (
    <Dialog.Root open onOpenChange={onCancel}>
      <Dialog.Content maxWidth="460px" aria-describedby={undefined}>
        <Dialog.Title>Incompatible Caps</Dialog.Title>
        <Callout.Root color="red" size="1">
          <Callout.Text>{reason}</Callout.Text>
        </Callout.Root>
        <Flex wrap="wrap" justify="end" gap="2" mt="4">
          <Button variant="soft" color="gray" onClick={onCancel}>
            Cancel
          </Button>
          <Button variant="soft" onClick={onConnect}>
            Connect anyway
          </Button>
          {converters.length > 0 && <Button onClick={onInsert}>Insert {converters.join(" + ")}</Button>}
        </Flex>
      </Dialog.Content>
    </Dialog.Root>
  );
}
