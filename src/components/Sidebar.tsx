import { TreeBranch } from "@aerogel/ui";
import { Box, Flex, Heading, TextField } from "@radix-ui/themes";
import { Search } from "lucide-preact";
import { useMemo, useState } from "preact/hooks";
import type { EditorContext } from "../editor/logic";
import type { GsElementInfo } from "../types";
import { ScreenRecordPreset } from "./ScreenRecordPreset";

/** The elements of one part of a class such as "Codec/Encoder/Video", and the parts below it. */
interface Category {
  children: Record<string, Category>;
  elements: GsElementInfo[];
  count: number;
}

const newCategory = (): Category => ({ children: {}, elements: [], count: 0 });

function buildTree(elements: GsElementInfo[]): Category {
  const root = newCategory();
  for (const element of elements) {
    let category = root;
    for (const part of (element.class || "Uncategorized").split("/").filter(Boolean)) {
      category = category.children[part] ??= newCategory();
      category.count++;
    }
    category.elements.push(element);
  }
  return root;
}

interface CategoryRowsProps {
  category: Category;
  path?: string;
  isExpanded: (path: string) => boolean;
  onToggle: (path: string) => void;
  onAddNode: (element: GsElementInfo) => void;
}

function CategoryRows({ category, path = "", ...tree }: CategoryRowsProps) {
  return (
    <>
      {Object.keys(category.children)
        .sort()
        .map((name) => {
          const child = category.children[name];
          const childPath = `${path}/${name}`;
          const expanded = tree.isExpanded(childPath);
          return (
            <TreeBranch
              key={childPath}
              label={name}
              badge={child.count}
              expanded={expanded}
              onToggle={() => tree.onToggle(childPath)}
            >
              {expanded && <CategoryRows category={child} path={childPath} {...tree} />}
            </TreeBranch>
          );
        })}
      {category.elements.map((element) => (
        <TreeBranch
          key={element.name}
          label={element.name}
          title={`${element.longname}\n${element.class}\nClick to add to the canvas`}
          onClick={() => tree.onAddNode(element)}
        />
      ))}
    </>
  );
}

interface SidebarProps {
  elements: GsElementInfo[];
  editor: EditorContext | null;
}

export function Sidebar({ elements, editor }: SidebarProps) {
  const [filter, setFilter] = useState("");
  const [expanded, setExpanded] = useState<Set<string>>(() => new Set());

  const query = filter.trim().toLowerCase();
  const tree = useMemo(
    () => buildTree(elements.filter((el) => `${el.name}\n${el.class}`.toLowerCase().includes(query))),
    [elements, query],
  );

  return (
    <Flex direction="column" gap="3" p="3" width="260px" flexShrink="0">
      <Heading size="2">Presets</Heading>
      <ScreenRecordPreset editor={editor} elements={elements} />
      <Heading size="2">Elements</Heading>
      <TextField.Root placeholder="Search..." value={filter} onInput={(e) => setFilter(e.currentTarget.value)}>
        <TextField.Slot>
          <Search size={14} />
        </TextField.Slot>
      </TextField.Root>
      <Box flexGrow="1" overflowY="auto">
        <CategoryRows
          category={tree}
          // Search results are always shown in full.
          isExpanded={(path) => query !== "" || expanded.has(path)}
          onToggle={(path) => setExpanded((prev) => prev.symmetricDifference(new Set([path])))}
          onAddNode={(element) => editor?.addGsNode(element)}
        />
      </Box>
    </Flex>
  );
}
