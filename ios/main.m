// App iOS "Dụng cụ an toàn điện": hiển thị index.html trong WKWebView,
// thêm hộp thoại JS (alert/confirm/prompt), lưu/chia sẻ file và in.
#include "sdk/mini_sdk.h"

enum { UIAlertActionStyleDefault = 0, UIAlertActionStyleCancel = 1, UIAlertControllerStyleAlert = 1 };
enum { NSUTF8StringEncoding = 4 };
enum { FlexibleWidthHeight = (1 << 1) | (1 << 4) };

@interface WebVC : UIViewController <WKScriptMessageHandler, WKUIDelegate>
@end

@implementation WebVC {
    WKWebView *_web;
}

- (void)viewDidLoad {
    [super viewDidLoad];
    UIView *root = [self view];
    [root setBackgroundColor:[UIColor systemBackgroundColor]];

    WKWebViewConfiguration *cfg = [WKWebViewConfiguration new];
    [cfg setAllowsInlineMediaPlayback:YES];
    [[cfg userContentController] addScriptMessageHandler:self name:@"iosApp"];
    _web = [[WKWebView alloc] initWithFrame:[root bounds] configuration:cfg];
    [_web setAutoresizingMask:FlexibleWidthHeight];
    [_web setUIDelegate:self];
    [root addSubview:_web];

    NSURL *page = [[NSBundle mainBundle] URLForResource:@"index" withExtension:@"html"];
    [_web loadFileURL:page allowingReadAccessToURL:[page URLByDeletingLastPathComponent]];
}

// Tin nhắn từ trang: {action:"save", name, text} hoặc {action:"print"}
- (void)userContentController:(WKUserContentController *)ucc didReceiveScriptMessage:(WKScriptMessage *)msg {
    NSDictionary *body = [msg body];
    NSString *action = [body objectForKey:@"action"];
    if ([action isEqualToString:@"save"]) {
        NSString *name = [[body objectForKey:@"name"] lastPathComponent];
        NSString *text = [body objectForKey:@"text"];
        NSString *b64 = [body objectForKey:@"b64"];
        NSString *path = [NSTemporaryDirectory() stringByAppendingPathComponent:name];
        if (b64) {  // file nhị phân (ví dụ .xlsx) gửi dạng base64
            NSData *d = [[NSData alloc] initWithBase64EncodedString:b64 options:0];
            if (!d || ![d writeToFile:path atomically:YES]) return;
        } else if (![text writeToFile:path atomically:YES encoding:NSUTF8StringEncoding error:0]) return;
        UIActivityViewController *share = [[UIActivityViewController alloc]
            initWithActivityItems:[NSArray arrayWithObject:[NSURL fileURLWithPath:path]] applicationActivities:nil];
        UIPopoverPresentationController *pop = [share popoverPresentationController];
        if (pop) {  // iPad bắt buộc có vị trí neo
            CGRect b = [[self view] bounds];
            [pop setSourceView:[self view]];
            [pop setSourceRect:CGRectMake(b.size.width / 2, b.size.height / 2, 1, 1)];
        }
        [self presentViewController:share animated:YES completion:0];
    } else if ([action isEqualToString:@"print"]) {
        UIPrintInfo *info = [UIPrintInfo printInfo];
        [info setJobName:@"Danh sách dụng cụ an toàn điện"];
        UIPrintInteractionController *pc = [UIPrintInteractionController sharedPrintController];
        [pc setPrintInfo:info];
        [pc setPrintFormatter:[_web viewPrintFormatter]];
        [pc presentAnimated:YES completionHandler:nil];
    }
}

// iOS 15+: trang xin dùng camera (quét QR). type 0 = camera; quyết định 1 = cho phép, 2 = từ chối.
- (void)webView:(WKWebView *)w requestMediaCapturePermissionForOrigin:(id)origin
    initiatedByFrame:(id)f type:(NSInteger)type decisionHandler:(void (^)(NSInteger))decide {
    decide(type == 0 ? 1 : 2);
}

// ---- Hộp thoại alert / confirm / prompt của JavaScript ----
- (void)webView:(WKWebView *)w runJavaScriptAlertPanelWithMessage:(NSString *)m
    initiatedByFrame:(id)f completionHandler:(void (^)(void))done {
    UIAlertController *a = [UIAlertController alertControllerWithTitle:nil message:m preferredStyle:UIAlertControllerStyleAlert];
    [a addAction:[UIAlertAction actionWithTitle:@"OK" style:UIAlertActionStyleDefault
                                        handler:^(UIAlertAction *x) { done(); }]];
    [self presentViewController:a animated:YES completion:0];
}

- (void)webView:(WKWebView *)w runJavaScriptConfirmPanelWithMessage:(NSString *)m
    initiatedByFrame:(id)f completionHandler:(void (^)(BOOL))done {
    UIAlertController *a = [UIAlertController alertControllerWithTitle:nil message:m preferredStyle:UIAlertControllerStyleAlert];
    [a addAction:[UIAlertAction actionWithTitle:@"Huỷ" style:UIAlertActionStyleCancel
                                        handler:^(UIAlertAction *x) { done(NO); }]];
    [a addAction:[UIAlertAction actionWithTitle:@"Đồng ý" style:UIAlertActionStyleDefault
                                        handler:^(UIAlertAction *x) { done(YES); }]];
    [self presentViewController:a animated:YES completion:0];
}

- (void)webView:(WKWebView *)w runJavaScriptTextInputPanelWithPrompt:(NSString *)p
    defaultText:(NSString *)def initiatedByFrame:(id)f completionHandler:(void (^)(NSString *))done {
    UIAlertController *a = [UIAlertController alertControllerWithTitle:nil message:p preferredStyle:UIAlertControllerStyleAlert];
    [a addTextFieldWithConfigurationHandler:^(UITextField *t) { [t setText:def]; }];
    [a addAction:[UIAlertAction actionWithTitle:@"Huỷ" style:UIAlertActionStyleCancel
                                        handler:^(UIAlertAction *x) { done(nil); }]];
    [a addAction:[UIAlertAction actionWithTitle:@"OK" style:UIAlertActionStyleDefault
                                        handler:^(UIAlertAction *x) { done([[[a textFields] firstObject] text]); }]];
    [self presentViewController:a animated:YES completion:0];
}
@end

@interface AppDelegate : UIResponder
@end

@implementation AppDelegate {
    UIWindow *_window;
}
- (UIWindow *)window { return _window; }
- (void)setWindow:(UIWindow *)w { _window = w; }
- (BOOL)application:(id)app didFinishLaunchingWithOptions:(NSDictionary *)opts {
    _window = [[UIWindow alloc] initWithFrame:[[UIScreen mainScreen] bounds]];
    [_window setRootViewController:[WebVC new]];
    [_window makeKeyAndVisible];
    return YES;
}
@end

int main(int argc, char **argv) {
    return UIApplicationMain(argc, argv, nil, NSStringFromClass([AppDelegate class]));
}
