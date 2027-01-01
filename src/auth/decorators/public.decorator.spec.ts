import { IS_PUBLIC_KEY, Public } from './public.decorator';

describe('Public decorator', () => {
  it('marks a handler as public', () => {
    class TestController {
      handler() {
        return undefined;
      }
    }

    const descriptor = Object.getOwnPropertyDescriptor(
      TestController.prototype,
      'handler',
    );
    Public()(TestController.prototype, 'handler', descriptor!);

    expect(
      Reflect.getMetadata(IS_PUBLIC_KEY, TestController.prototype.handler),
    ).toBe(true);
  });
});
