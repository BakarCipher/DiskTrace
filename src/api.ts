export type Row = {
  id: string;
  name: string;
  kind: string;
  status: string;
  size: number;
  sha256: string | null;
  created: string;
  details: Record<string, any>;
  parent_id: string | null;
  case_id: string;
};
export type Case = {
  id: string;
  title: string;
  description: string;
  objectives: string;
  priority: string;
  status: string;
  owner_id: string;
  created: string;
};
export type User = {
  id: string;
  email: string;
  name: string;
  role: string;
  active: boolean;
};
let csrf = "";
export function setCsrf(s: string) {
  csrf = s;
}
export async function api<T = any>(
  url: string,
  body?: any,
  method?: string,
): Promise<T> {
  const response = await fetch("/api" + url, {
    method: method || (body ? "POST" : "GET"),
    credentials: "same-origin",
    headers: {
      ...(body ? { "Content-Type": "application/json" } : {}),
      "X-CSRF-Token": csrf,
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  if (!response.ok) {
    let error;
    try {
      error = await response.json();
    } catch {
      throw new Error("Server unavailable (" + response.status + ")");
    }
    throw new Error(
      typeof error.detail === "string"
        ? error.detail
        : JSON.stringify(error.detail),
    );
  }
  return response.json();
}
export function upload(
  caseId: string,
  kind: string,
  file: File,
  progress: (n: number) => void,
): Promise<Row> {
  return new Promise((resolve, reject) => {
    const data = new FormData();
    data.append("case_id", caseId);
    data.append("kind", kind);
    data.append("file", file);
    const xhr = new XMLHttpRequest();
    xhr.open("POST", "/api/upload");
    xhr.setRequestHeader("X-CSRF-Token", csrf);
    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable) progress(Math.round((e.loaded / e.total) * 100));
    };
    xhr.onerror = () => reject(new Error("Upload connection failed"));
    xhr.onload = () => {
      let result;
      try {
        result = JSON.parse(xhr.responseText);
      } catch {
        reject(new Error("Invalid upload response"));
        return;
      }
      xhr.status < 300
        ? resolve(result)
        : reject(new Error(result.detail || "Upload failed"));
    };
    xhr.send(data);
  });
}
export function download(row: Row, reason = "Investigation review") {
  const a = document.createElement("a");
  a.href =
    "/api/records/" + row.id + "/download?reason=" + encodeURIComponent(reason);
  a.download = row.name;
  a.click();
}
export const bytes = (n: number) =>
  n < 1024
    ? n + " B"
    : n < 1048576
      ? (n / 1024).toFixed(1) + " KB"
      : n < 1073741824
        ? (n / 1048576).toFixed(1) + " MB"
        : (n / 1073741824).toFixed(2) + " GB";
export const date = (s: string) =>
  new Date(s).toLocaleString(undefined, { timeZone: "UTC" }) + " UTC";
