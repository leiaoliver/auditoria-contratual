import "@testing-library/jest-dom";
import { TextDecoder, TextEncoder } from "node:util";

// O jsdom não expõe TextEncoder/TextDecoder, usados no consumo do streaming.
Object.assign(globalThis, { TextDecoder, TextEncoder });
