// Khai báo tối thiểu các API của iOS mà app dùng (thay cho iOS SDK của Xcode,
// để dựng được trên Linux). Chỉ khai báo đúng những gì main.m cần.
#pragma once
typedef signed char BOOL;
#define YES ((BOOL)1)
#define NO ((BOOL)0)
#define nil ((id)0)
typedef unsigned long NSUInteger;
typedef long NSInteger;
typedef double CGFloat;
typedef struct { CGFloat x, y; } CGPoint;
typedef struct { CGFloat width, height; } CGSize;
typedef struct { CGPoint origin; CGSize size; } CGRect;
static inline CGRect CGRectMake(CGFloat x, CGFloat y, CGFloat w, CGFloat h) { CGRect r = {{x, y}, {w, h}}; return r; }

@protocol NSObject @end
__attribute__((objc_root_class))
@interface NSObject <NSObject> { Class isa; }
+ (instancetype)alloc;
+ (instancetype)new;
+ (Class)class;
- (instancetype)init;
- (instancetype)retain;
- (void)release;
@end

@interface NSString : NSObject
+ (instancetype)stringWithUTF8String:(const char *)s;
- (NSString *)stringByAppendingPathComponent:(NSString *)c;
- (BOOL)isEqualToString:(NSString *)s;
- (BOOL)writeToFile:(NSString *)path atomically:(BOOL)a encoding:(NSUInteger)enc error:(id *)err;
- (NSString *)lastPathComponent;
@end
@interface NSData : NSObject
- (instancetype)initWithBase64EncodedString:(NSString *)s options:(NSUInteger)o;
- (BOOL)writeToFile:(NSString *)path atomically:(BOOL)a;
@end
@interface NSArray : NSObject
+ (instancetype)arrayWithObject:(id)o;
- (id)firstObject;
@end
@interface NSDictionary : NSObject
- (id)objectForKey:(id)k;
@end
@interface NSURL : NSObject
+ (instancetype)fileURLWithPath:(NSString *)p;
- (NSURL *)URLByDeletingLastPathComponent;
@end
@interface NSBundle : NSObject
+ (NSBundle *)mainBundle;
- (NSURL *)URLForResource:(NSString *)n withExtension:(NSString *)e;
@end
NSString *NSTemporaryDirectory(void);
NSString *NSStringFromClass(Class c);

@interface UIResponder : NSObject @end
@interface UIColor : NSObject
+ (UIColor *)systemBackgroundColor;
@end
@interface UIScreen : NSObject
+ (UIScreen *)mainScreen;
- (CGRect)bounds;
@end
@interface UIView : UIResponder
- (instancetype)initWithFrame:(CGRect)f;
- (void)setBackgroundColor:(UIColor *)c;
- (void)setAutoresizingMask:(NSUInteger)m;
- (CGRect)bounds;
- (void)addSubview:(UIView *)v;
@end
@interface UIViewController : UIResponder
- (UIView *)view;
- (void)viewDidLoad;
- (void)presentViewController:(UIViewController *)vc animated:(BOOL)a completion:(void (^)(void))c;
- (id)popoverPresentationController;
@end
@interface UIPopoverPresentationController : NSObject
- (void)setSourceView:(UIView *)v;
- (void)setSourceRect:(CGRect)r;
@end
@interface UIWindow : UIView
- (void)setRootViewController:(UIViewController *)vc;
- (void)makeKeyAndVisible;
@end
@interface UIAlertAction : NSObject
+ (instancetype)actionWithTitle:(NSString *)t style:(NSInteger)s handler:(void (^)(UIAlertAction *))h;
@end
@interface UITextField : UIView
- (NSString *)text;
- (void)setText:(NSString *)t;
@end
@interface UIAlertController : UIViewController
+ (instancetype)alertControllerWithTitle:(NSString *)t message:(NSString *)m preferredStyle:(NSInteger)s;
- (void)addAction:(UIAlertAction *)a;
- (void)addTextFieldWithConfigurationHandler:(void (^)(UITextField *))h;
- (NSArray *)textFields;
@end
@interface UIActivityViewController : UIViewController
- (instancetype)initWithActivityItems:(NSArray *)items applicationActivities:(NSArray *)acts;
@end
@interface UIPrintInfo : NSObject
+ (UIPrintInfo *)printInfo;
- (void)setJobName:(NSString *)n;
@end
@interface UIPrintInteractionController : NSObject
+ (UIPrintInteractionController *)sharedPrintController;
- (void)setPrintInfo:(UIPrintInfo *)i;
- (void)setPrintFormatter:(id)f;
- (BOOL)presentAnimated:(BOOL)a completionHandler:(id)h;
@end
int UIApplicationMain(int argc, char **argv, NSString *principal, NSString *delegate);

@protocol WKScriptMessageHandler <NSObject> @end
@protocol WKUIDelegate <NSObject> @end
@interface WKUserContentController : NSObject
- (void)addScriptMessageHandler:(id)h name:(NSString *)n;
@end
@interface WKWebViewConfiguration : NSObject
- (WKUserContentController *)userContentController;
- (void)setAllowsInlineMediaPlayback:(BOOL)b;
@end
@interface WKScriptMessage : NSObject
- (id)body;
@end
@interface WKWebView : UIView
- (instancetype)initWithFrame:(CGRect)f configuration:(WKWebViewConfiguration *)c;
- (void)setUIDelegate:(id)d;
- (id)loadFileURL:(NSURL *)u allowingReadAccessToURL:(NSURL *)r;
- (id)viewPrintFormatter;
@end
