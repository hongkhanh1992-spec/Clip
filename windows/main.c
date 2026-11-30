// Chương trình Windows "Sổ dụng cụ an toàn điện".
// Giải nén giao diện (index.html, nằm sẵn trong file .exe) vào
// %LOCALAPPDATA%\DungCuAnToanDien\app rồi mở bằng Microsoft Edge (hoặc Chrome)
// ở chế độ cửa sổ ứng dụng, với hồ sơ riêng để dữ liệu được giữ cố định.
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
#include "embedded.h"

#define APP_DIR_NAME L"DungCuAnToanDien"
#define TITLE L"Sổ dụng cụ an toàn điện"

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

int WINAPI wWinMain(HINSTANCE hInst, HINSTANCE hPrev, PWSTR cmd, int show) {
    (void)hInst; (void)hPrev; (void)cmd; (void)show;
    wchar_t local[MAX_PATH], root[MAX_PATH], appdir[MAX_PATH], profile[MAX_PATH], path[MAX_PATH];
    if (FAILED(SHGetFolderPathW(NULL, CSIDL_LOCAL_APPDATA, NULL, 0, local)))
        fail(L"Không tìm thấy thư mục dữ liệu của người dùng.");
    swprintf(root, MAX_PATH, L"%ls\\%ls", local, APP_DIR_NAME);
    swprintf(appdir, MAX_PATH, L"%ls\\app", root);
    swprintf(profile, MAX_PATH, L"%ls\\profile", root);
    CreateDirectoryW(root, NULL);
    CreateDirectoryW(appdir, NULL);
    CreateDirectoryW(profile, NULL);

    // Luôn ghi đè giao diện bằng bản trong .exe, để cập nhật khi thay .exe mới.
    for (unsigned i = 0; i < EMBEDDED_COUNT; i++) {
        swprintf(path, MAX_PATH, L"%ls\\%ls", appdir, embedded_files[i].name);
        if (!write_file(path, embedded_files[i].data, embedded_files[i].len))
            fail(L"Không ghi được file giao diện vào thư mục dữ liệu.");
    }
    wchar_t index[MAX_PATH], url[4 * MAX_PATH];
    swprintf(index, MAX_PATH, L"%ls\\index.html", appdir);
    to_file_url(index, url, 4 * MAX_PATH);

    wchar_t browser[MAX_PATH];
    if (find_browser(browser, MAX_PATH)) {
        wchar_t args[8 * MAX_PATH];
        swprintf(args, 8 * MAX_PATH,
                 L"--app=\"%ls\" --user-data-dir=\"%ls\" --no-first-run --no-default-browser-check "
                 L"--disable-features=Translate --window-size=1150,850",
                 url, profile);
        HINSTANCE r = ShellExecuteW(NULL, L"open", browser, args, NULL, SW_SHOWNORMAL);
        if ((INT_PTR)r > 32) return 0;
    }
    // Không có Edge/Chrome: mở bằng trình duyệt mặc định.
    MessageBoxW(NULL,
                L"Không tìm thấy Microsoft Edge hoặc Google Chrome.\n"
                L"Chương trình sẽ mở bằng trình duyệt mặc định. Dữ liệu được lưu trong trình duyệt đó.",
                TITLE, MB_ICONINFORMATION | MB_OK);
    if ((INT_PTR)ShellExecuteW(NULL, L"open", index, NULL, NULL, SW_SHOWNORMAL) <= 32)
        fail(L"Không mở được giao diện.");
    return 0;
}
