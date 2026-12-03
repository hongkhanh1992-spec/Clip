// Bộ cài "Tạo hệ thống Sổ dụng cụ an toàn điện cho đơn vị".
// Giải nén trình hướng dẫn (index.html, nằm sẵn trong .exe) vào %LOCALAPPDATA%\SoDCAT-DonVi\app,
// chép chính nó vào đó, tạo biểu tượng "Sổ dụng cụ an toàn điện" trên màn hình, rồi mở bằng Edge/Chrome
// (cửa sổ ứng dụng, hồ sơ trình duyệt bình thường: sổ mở sau đó trong Edge vẫn là cùng dữ liệu).
// Thiết lập xong, mở lại biểu tượng là vào thẳng web của đơn vị.
#ifndef UNICODE
#define UNICODE
#endif
#ifndef _UNICODE
#define _UNICODE
#endif
#include <windows.h>
#include <shellapi.h>
#include <shlobj.h>
#include <wchar.h>
#include <objbase.h>
#include <shobjidl.h>
#include <objidl.h>
#include "embedded.h"

#define APP_DIR_NAME L"SoDCAT-DonVi"
#define TITLE L"Sổ dụng cụ an toàn điện - bộ cài đơn vị"

static void fail(const wchar_t *msg) {
    MessageBoxW(NULL, msg, TITLE, MB_ICONERROR | MB_OK);
    ExitProcess(1);
}

static BOOL write_file(const wchar_t *path, const unsigned char *data, unsigned int len) {
    HANDLE h = CreateFileW(path, GENERIC_WRITE, 0, NULL, CREATE_ALWAYS, FILE_ATTRIBUTE_NORMAL, NULL);
    if (h == INVALID_HANDLE_VALUE) return FALSE;
    DWORD written = 0;
    BOOL ok = WriteFile(h, data, len, &written, NULL) && written == len;
    CloseHandle(h);
    return ok;
}

static BOOL file_exists(const wchar_t *p) {
    DWORD a = GetFileAttributesW(p);
    return a != INVALID_FILE_ATTRIBUTES && !(a & FILE_ATTRIBUTE_DIRECTORY);
}

// Tìm trình duyệt: Edge trước, rồi Chrome. Trả về TRUE nếu tìm thấy.
static BOOL find_browser(wchar_t *out, DWORD cap) {
    static const wchar_t *exes[] = { L"msedge.exe", L"chrome.exe" };
    static const wchar_t *rels[] = {
        L"\\Microsoft\\Edge\\Application\\msedge.exe",
        L"\\Google\\Chrome\\Application\\chrome.exe",
    };
    static const wchar_t *bases[] = { L"ProgramFiles(x86)", L"ProgramFiles", L"LOCALAPPDATA" };
    for (int i = 0; i < 2; i++) {
        // 1) Đăng ký App Paths
        wchar_t key[256];
        swprintf(key, 256, L"SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\App Paths\\%ls", exes[i]);
        HKEY roots[] = { HKEY_LOCAL_MACHINE, HKEY_CURRENT_USER };
        for (int r = 0; r < 2; r++) {
            DWORD sz = cap * sizeof(wchar_t);
            if (RegGetValueW(roots[r], key, NULL, RRF_RT_REG_SZ, NULL, out, &sz) == ERROR_SUCCESS && file_exists(out))
                return TRUE;
        }
        // 2) Thư mục cài đặt thông dụng
        for (int b = 0; b < 3; b++) {
            wchar_t base[MAX_PATH];
            if (!GetEnvironmentVariableW(bases[b], base, MAX_PATH)) continue;
            swprintf(out, cap, L"%ls%ls", base, rels[i]);
            if (file_exists(out)) return TRUE;
        }
    }
    return FALSE;
}

// Đổi đường dẫn Windows thành địa chỉ file:///C:/...
static void to_file_url(const wchar_t *path, wchar_t *url, size_t cap) {
    size_t n = 0;
    const wchar_t *prefix = L"file:///";
    for (const wchar_t *p = prefix; *p && n + 1 < cap; p++) url[n++] = *p;
    for (const wchar_t *p = path; *p && n + 4 < cap; p++) {
        wchar_t c = *p;
        if (c == L'\\') url[n++] = L'/';
        else if (c == L' ' || c == L'#' || c == L'%' || c == L'?') {
            n += swprintf(url + n, cap - n, L"%%%02X", (unsigned)c);
        } else url[n++] = c;
    }
    url[n] = 0;
}


// Chép .exe vào thư mục cài và tạo biểu tượng trên màn hình (nếu chưa có).
static void install_shortcut(const wchar_t *root) {
    wchar_t self[MAX_PATH], dst[MAX_PATH], desk[MAX_PATH], lnk[MAX_PATH];
    if (!GetModuleFileNameW(NULL, self, MAX_PATH)) return;
    swprintf(dst, MAX_PATH, L"%ls\\SoDCAT-DonVi.exe", root);
    if (_wcsicmp(self, dst) != 0) CopyFileW(self, dst, FALSE);
    if (!file_exists(dst)) return;
    if (FAILED(SHGetFolderPathW(NULL, CSIDL_DESKTOPDIRECTORY, NULL, 0, desk))) return;
    swprintf(lnk, MAX_PATH, L"%ls\\Sổ dụng cụ an toàn điện.lnk", desk);
    if (file_exists(lnk)) return;
    if (FAILED(CoInitialize(NULL))) return;
    IShellLinkW *sl = NULL;
    if (SUCCEEDED(CoCreateInstance(&CLSID_ShellLink, NULL, CLSCTX_INPROC_SERVER, &IID_IShellLinkW, (void **)&sl))) {
        sl->lpVtbl->SetPath(sl, dst);
        sl->lpVtbl->SetDescription(sl, L"Sổ dụng cụ an toàn điện của đơn vị");
        sl->lpVtbl->SetIconLocation(sl, dst, 0);
        IPersistFile *pf = NULL;
        if (SUCCEEDED(sl->lpVtbl->QueryInterface(sl, &IID_IPersistFile, (void **)&pf))) {
            pf->lpVtbl->Save(pf, lnk, TRUE);
            pf->lpVtbl->Release(pf);
        }
        sl->lpVtbl->Release(sl);
    }
    CoUninitialize();
}

int WINAPI wWinMain(HINSTANCE hInst, HINSTANCE hPrev, PWSTR cmd, int show) {
    (void)hInst; (void)hPrev; (void)cmd; (void)show;
    wchar_t local[MAX_PATH], root[MAX_PATH], appdir[MAX_PATH], path[MAX_PATH];
    if (FAILED(SHGetFolderPathW(NULL, CSIDL_LOCAL_APPDATA, NULL, 0, local)))
        fail(L"Không tìm thấy thư mục dữ liệu của người dùng.");
    swprintf(root, MAX_PATH, L"%ls\\%ls", local, APP_DIR_NAME);
    swprintf(appdir, MAX_PATH, L"%ls\\app", root);
    CreateDirectoryW(root, NULL);
    CreateDirectoryW(appdir, NULL);

    // Luôn ghi đè giao diện bằng bản trong .exe, để cập nhật khi thay .exe mới.
    for (unsigned i = 0; i < EMBEDDED_COUNT; i++) {
        swprintf(path, MAX_PATH, L"%ls\\%ls", appdir, embedded_files[i].name);
        if (!write_file(path, embedded_files[i].data, embedded_files[i].len))
            fail(L"Không ghi được file giao diện vào thư mục dữ liệu.");
    }
    install_shortcut(root);
    wchar_t index[MAX_PATH], url[4 * MAX_PATH];
    swprintf(index, MAX_PATH, L"%ls\\index.html", appdir);
    to_file_url(index, url, 4 * MAX_PATH);

    wchar_t browser[MAX_PATH];
    if (find_browser(browser, MAX_PATH)) {
        wchar_t args[8 * MAX_PATH];
        swprintf(args, 8 * MAX_PATH,
                 L"--app=\"%ls\" --no-first-run --no-default-browser-check --window-size=1000,860",
                 url);
        HINSTANCE r = ShellExecuteW(NULL, L"open", browser, args, NULL, SW_SHOWNORMAL);
        if ((INT_PTR)r > 32) return 0;
    }
    // Không có Edge/Chrome: mở bằng trình duyệt mặc định.
    MessageBoxW(NULL,
                L"Không tìm thấy Microsoft Edge hoặc Google Chrome.\n"
                L"Chương trình sẽ mở bằng trình duyệt mặc định.",
                TITLE, MB_ICONINFORMATION | MB_OK);
    if ((INT_PTR)ShellExecuteW(NULL, L"open", index, NULL, NULL, SW_SHOWNORMAL) <= 32)
        fail(L"Không mở được giao diện.");
    return 0;
}
