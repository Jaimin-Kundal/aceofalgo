import { CodeBlock } from "@/components/code/CodeBlock";
import { event } from "@/config/event";

/** How to install the league library: from pip once it is published, from the starter kit until then. */
export function GetLibrary() {
  if (event.libraryOnPip) return <CodeBlock lang="bash" code="pip install aceofalgo" />;
  return (
    <>
      <p>
        <a href={event.starterKitUrl ?? undefined} download>
          Download the starter kit
        </a>
        , unzip it, open a terminal in that folder and run:
      </p>
      <CodeBlock lang="bash" code="pip install ." />
    </>
  );
}
