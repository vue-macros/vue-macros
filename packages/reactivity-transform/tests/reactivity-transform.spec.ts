import { parse } from '@babel/parser'
import { describe, expect, test } from 'vitest'
import { ref } from 'vue'
import { transform } from '../src/core/transform.ts'

function assertCode(code: string) {
  // parse the generated code to make sure it is valid
  try {
    parse(code, {
      sourceType: 'module',
      plugins: ['typescript'],
    })
  } catch (error: any) {
    // eslint-disable-next-line no-console
    console.log(code)
    throw error
  }
  expect(code).toMatchSnapshot()
}

test('$ unwrapping', () => {
  const { code, rootRefs } = transform(`
    import { ref, shallowRef } from 'vue'
    let foo = $(ref())
    export let a = $(ref(1))
    let b = $(shallowRef({
      count: 0
    }))
    let c = () => {}
    let d
    label: var e = $(ref())
    `)
  expect(code).not.toMatch(`$(ref())`)
  expect(code).not.toMatch(`$(ref(1))`)
  expect(code).not.toMatch(`$(shallowRef({`)
  expect(code).toMatch(`let foo = (ref())`)
  expect(code).toMatch(`export let a = (ref(1))`)
  expect(code).toMatch(`
    let b = (shallowRef({
      count: 0
    }))
    `)
  // normal declarations left untouched
  expect(code).toMatch(`let c = () => {}`)
  expect(code).toMatch(`let d`)
  expect(code).toMatch(`label: var e = (ref())`)
  expect(rootRefs).toStrictEqual(['foo', 'a', 'b', 'e'])
  assertCode(code)
})

test('$ref & $shallowRef declarations', () => {
  const { code, rootRefs, importedHelpers } = transform(`
    let foo = $ref()
    export let a = $ref(1)
    let b = $shallowRef({
      count: 0
    })
    let c = () => {}
    let d
    label: var e = $ref()
    `)
  expect(code).toMatch(
    `import { ref as _ref, shallowRef as _shallowRef } from 'vue'`,
  )
  expect(code).not.toMatch(`$ref()`)
  expect(code).not.toMatch(`$ref(1)`)
  expect(code).not.toMatch(`$shallowRef({`)
  expect(code).toMatch(`let foo = _ref()`)
  expect(code).toMatch(`let a = _ref(1)`)
  expect(code).toMatch(`
    let b = _shallowRef({
      count: 0
    })
    `)
  // normal declarations left untouched
  expect(code).toMatch(`let c = () => {}`)
  expect(code).toMatch(`let d`)
  expect(code).toMatch(`label: var e = _ref()`)
  expect(rootRefs).toStrictEqual(['foo', 'a', 'b', 'e'])
  expect(importedHelpers).toStrictEqual(['ref', 'shallowRef'])
  assertCode(code)
})

test('multi $ref declarations', () => {
  const { code, rootRefs, importedHelpers } = transform(`
    let a = $ref(1), b = $ref(2), c = $ref({
      count: 0
    })
    `)
  expect(code).toMatch(`
    let a = _ref(1), b = _ref(2), c = _ref({
      count: 0
    })
    `)
  expect(rootRefs).toStrictEqual(['a', 'b', 'c'])
  expect(importedHelpers).toStrictEqual(['ref'])
  assertCode(code)
})

test('$computed declaration', () => {
  const { code, rootRefs, importedHelpers } = transform(`
    let a = $computed(() => 1)
    `)
  expect(code).toMatch(`
    let a = _computed(() => 1)
    `)
  expect(rootRefs).toStrictEqual(['a'])
  expect(importedHelpers).toStrictEqual(['computed'])
  assertCode(code)
})

test('$toRef declaration', () => {
  const { code, rootRefs, importedHelpers } = transform(`
    let a = $toRef(b)
    `)
  expect(code).toMatch(`
    let a = _toRef(b)
    `)
  expect(rootRefs).toStrictEqual(['a'])
  expect(importedHelpers).toStrictEqual(['toRef'])
  assertCode(code)
})

test('$customRef declaration', () => {
  const { code, rootRefs, importedHelpers } = transform(`
    let a = $customRef((track, trigger) => {})
    `)
  expect(code).toMatch(`
    let a = _customRef((track, trigger) => {})
    `)
  expect(rootRefs).toStrictEqual(['a'])
  expect(importedHelpers).toStrictEqual(['customRef'])
  assertCode(code)
})

test('mixing $ref & $computed declarations', () => {
  const { code, rootRefs, importedHelpers } = transform(`
    let a = $ref(1), b = $computed(() => a + 1)
    `)
  expect(code).toMatch(`
    let a = _ref(1), b = _computed(() => a.value + 1)
    `)
  expect(rootRefs).toStrictEqual(['a', 'b'])
  expect(importedHelpers).toStrictEqual(['ref', 'computed'])
  assertCode(code)
})

test('accessing ref binding', () => {
  const { code } = transform(`
    let a = $ref(1)
    console.log(a)
    function get() {
      return a + 1
    }
    `)
  expect(code).toMatch(`console.log(a.value)`)
  expect(code).toMatch(`return a.value + 1`)
  assertCode(code)
})

describe('cases that should not append .value', () => {
  test('member expression', () => {
    const { code } = transform(`
      let a = $ref(1)
      console.log(b.a)
      `)
    expect(code).not.toMatch(`a.value`)
  })

  test('function argument', () => {
    const { code } = transform(`
      let a = $ref(1)
      function get(a) {
        return a + 1
      }
      function get2({ a }) {
        return a + 1
      }
      function get3([a]) {
        return a + 1
      }
      `)
    expect(code).not.toMatch(`a.value`)
  })

  test('for in/of loops', () => {
    const { code } = transform(`
    let a = $ref(1)
    for (const [a, b] of arr) {
      console.log(a)
    }
    for (let a in arr) {
      console.log(a)
    }
    `)
    expect(code).not.toMatch(`a.value`)
  })
})

describe('loop and switch scopes', () => {
  function run(code: string) {
    const logs: unknown[][] = []
    const body = code.replace(
      /^import \{ ref as _ref \} from 'vue'\n/,
      'const _ref = ref\n',
    )
    new Function('ref', 'log', body)(ref, (...args: unknown[]) =>
      logs.push(args),
    )
    return logs
  }

  test('for loop head bindings', () => {
    const { code } = transform(`
    let a = $ref(0)
    for (const a of [1]) console.log(a) // of
    for (const a in { x: 1 }) console.log(a) // in
    for (let a = 0; a < 1; a++) console.log(a) // for
    label: for (let a = 0; a < 1; a++) continue label
    for (let i = 0; i < 1; i++) {
      for (const a of [1]) console.log(a) // nested
      console.log(a) // inner loop body
    }
    console.log(a) // after loops
    function f() {
      for (var a = 0; a < 1; a++) {}
      return a // var
    }
    for (a of [1]) {}
    for (let b = $ref(0); b < 1; b++) {}
    `)
    expect(code).toMatch(`console.log(a) // of`)
    expect(code).toMatch(`console.log(a) // in`)
    expect(code).toMatch(`for (let a = 0; a < 1; a++) console.log(a) // for`)
    expect(code).toMatch(`label: for (let a = 0; a < 1; a++) continue label`)
    expect(code).toMatch(`console.log(a) // nested`)
    expect(code).toMatch(`console.log(a.value) // inner loop body`)
    expect(code).toMatch(`console.log(a.value) // after loops`)
    expect(code).toMatch(`return a // var`)
    expect(code).toMatch(`for (a.value of [1]) {}`)
    expect(code).toMatch(`for (let b = _ref(0); b.value < 1; b.value++) {}`)
    assertCode(code)
  })

  test('switch bindings', () => {
    const { code } = transform(`
    let a = $ref(0)
    let b = $ref(0)
    switch (a) {
      case 1:
        const a = 1
        function b() {}
      default:
        console.log(a, b) // case
    }
    switch (b) {
      default:
        console.log(a, b) // outer
    }
    `)
    expect(code).toMatch(`switch (a.value) {`)
    expect(code).toMatch(`console.log(a, b) // case`)
    expect(code).toMatch(`switch (b.value) {`)
    expect(code).toMatch(`console.log(a.value, b.value) // outer`)
    assertCode(code)
  })

  test('class static block bindings', () => {
    const { code } = transform(`
    let a = $ref(0)
    class Foo {
      static {
        const a = 1
        console.log(a) // static
      }
    }
    console.log(a) // outer
    `)
    expect(code).toMatch(`console.log(a) // static`)
    expect(code).toMatch(`console.log(a.value) // outer`)
    assertCode(code)
  })

  test('runtime result', () => {
    const { code } = transform(`
    let item = $ref('none')
    for (const item of ['a', 'b']) {}
    log(item)

    let i = $ref(0)
    for (let i = 0; i < 2; i++) log('loop', i)
    log(i)

    let mode = $ref('outer')
    switch (mode) {
      default:
        const mode = 'inner'
        log(mode)
    }
    log(mode)
    `)
    expect(run(code)).toStrictEqual([
      ['none'],
      ['loop', 0],
      ['loop', 1],
      [0],
      ['inner'],
      ['outer'],
    ])
  })
})

test('mutating ref binding', () => {
  const { code } = transform(`
    let a = $ref(1)
    let b = $ref({ count: 0 })
    function inc() {
      a++
      a = a + 1
      b.count++
      b.count = b.count + 1
      ;({ a } = { a: 2 })
      ;[a] = [1]
    }
    `)
  expect(code).toMatch(`a.value++`)
  expect(code).toMatch(`a.value = a.value + 1`)
  expect(code).toMatch(`b.value.count++`)
  expect(code).toMatch(`b.value.count = b.value.count + 1`)
  expect(code).toMatch(`;({ a: a.value } = { a: 2 })`)
  expect(code).toMatch(`;[a.value] = [1]`)
  assertCode(code)
})

test('using ref binding in property shorthand', () => {
  const { code } = transform(`
    let a = $ref(1)
    const b = { a }
    function test() {
      const { a } = b
    }
    `)
  expect(code).toMatch(`const b = { a: a.value }`)
  // should not convert destructure
  expect(code).toMatch(`const { a } = b`)
  assertCode(code)
})

test('should not rewrite scope variable', () => {
  const { code } = transform(`

      let a = $ref(1)
      let b = $ref(1)
      let d = $ref(1)
      const e = 1
      function test() {
        const a = 2
        console.log(a)
        console.log(b)
        let c = { c: 3 }
        console.log(c)
        console.log(d)
        console.log(e)
      }
      let err = $ref(null)
      try {
      } catch (err) {
        console.log(err)
      }
    `)
  expect(code).toMatch('console.log(a)')
  expect(code).toMatch('console.log(b.value)')
  expect(code).toMatch('console.log(c)')
  expect(code).toMatch('console.log(d.value)')
  expect(code).toMatch('console.log(e)')
  expect(code).toMatch('console.log(err)')
  assertCode(code)
})

test('object destructure', () => {
  const { code, rootRefs } = transform(`
    let n = $ref(1), { a, b: c, d = 1, e: f = 2, [g]: h } = $(useFoo())
    let { foo } = $(useSomething(() => 1));
    console.log(n, a, c, d, f, h, foo)
    `)
  expect(code).toMatch(`a = _toRef(__$temp_1, 'a')`)
  expect(code).toMatch(`c = _toRef(__$temp_1, 'b')`)
  expect(code).toMatch(`d = _toRef(__$temp_1, 'd', 1)`)
  expect(code).toMatch(`f = _toRef(__$temp_1, 'e', 2)`)
  expect(code).toMatch(`h = _toRef(__$temp_1, g)`)
  expect(code).toMatch(`foo = _toRef(__$temp_2, 'foo')`)
  expect(code).toMatch(
    `console.log(n.value, a.value, c.value, d.value, f.value, h.value, foo.value)`,
  )
  expect(rootRefs).toStrictEqual(['n', 'a', 'c', 'd', 'f', 'h', 'foo'])
  assertCode(code)
})

test('object destructure w/ mid-path default values', () => {
  const { code, rootRefs } = transform(`
    const { a: { b } = { b: 123 }} = $(useFoo())
    console.log(b)
  `)
  expect(code).toMatch(`b = _toRef((__$temp_1.a || { b: 123 }), 'b')`)
  expect(code).toMatch(`console.log(b.value)`)
  expect(rootRefs).toStrictEqual(['b'])
  assertCode(code)
})

test('array destructure', () => {
  const { code, rootRefs } = transform(`
    let n = $ref(1), [a, b = 1] = $(useFoo())
    console.log(n, a, b)
    `)
  expect(code).toMatch(`a = _toRef(__$temp_1, 0)`)
  expect(code).toMatch(`b = _toRef(__$temp_1, 1, 1)`)
  expect(code).toMatch(`console.log(n.value, a.value, b.value)`)
  expect(rootRefs).toStrictEqual(['n', 'a', 'b'])
  assertCode(code)
})

test('nested destructure', () => {
  const { code, rootRefs } = transform(`
    let [{ a: { b }}] = $(useFoo())
    let { c: [d, e] } = $(useBar())
    console.log(b, d, e)
    `)
  expect(code).toMatch(`b = _toRef(__$temp_1[0].a, 'b')`)
  expect(code).toMatch(`d = _toRef(__$temp_2.c, 0)`)
  expect(code).toMatch(`e = _toRef(__$temp_2.c, 1)`)
  expect(rootRefs).toStrictEqual(['b', 'd', 'e'])
  assertCode(code)
})

test('$$', () => {
  const { code } = transform(`
    let a = $ref(1)
    const b = $$(a)
    const c = $$({ a })
    callExternal($$(a))
    `)
  expect(code).toMatch(`const b = (a)`)
  expect(code).toMatch(`const c = ({ a })`)
  expect(code).toMatch(`callExternal((a))`)
  assertCode(code)
})

test('$$ with some edge cases', () => {
  const { code } = transform(`
    $$(  /* 2 */ count /* 2 */   )
    $$(   count /* 2 */, /**/ a   )
    $$(   (count /* 2 */, /**/ a) /**/   )
    {
      a:$$(count,a)
    }
    $$((count) + 1)
    $$([count])
    $$ (count )
    console.log($$($$(a)))
    $$(a,b)
    $$($$((a++,b)))
    count = $$( a++ ,b)
    count = ()=>$$(a++,b)
    let r1 = $ref(a, $$(a++,b))
    let r2 = { a:$$(a++,b),b:$$ (a) }
    switch($$(c)){
      case d:
        $$(a)
        $$($$(h,f))
        break
    }
    ($$(count++,$$(count),$$(count,a)))
    `)
  expect(code).toMatch(`/* 2 */ count /* 2 */`)
  expect(code).toMatch(`;(   count /* 2 */, /**/ a   )`)
  expect(code).toMatch(`;(   (count /* 2 */, /**/ a) /**/   )`)
  expect(code).toMatch(`a:(count,a)`)
  expect(code).toMatch(`;((count) + 1)`)
  expect(code).toMatch(`;([count])`)
  expect(code).toMatch(`;(a,b)`)
  expect(code).toMatch(`log(((a)))`)
  expect(code).toMatch(`count = ( a++ ,b)`)
  expect(code).toMatch(`()=>(a++,b)`)
  expect(code).toMatch(`_ref(a, (a++,b))`)
  expect(code).toMatch(`{ a:(a++,b),b: (a) }`)
  expect(code).toMatch(`switch((c))`)
  expect(code).toMatch(`;((h,f))`)
  expect(code).toMatch(`((count++,(count),(count,a)))`)
  assertCode(code)
})

test('nested scopes', () => {
  const { code, rootRefs } = transform(`
    let a = $ref(0)
    let b = $ref(0)
    let c = 0

    a++ // outer a
    b++ // outer b
    c++ // outer c

    let bar = $ref(0)
    bar++ // outer bar

    function foo({ a }) {
      a++ // inner a
      b++ // inner b
      let c = $ref(0)
      c++ // inner c
      let d = $ref(0)

      function bar(c) {
        c++ // nested c
        d++ // nested d
      }
      bar() // inner bar

      if (true) {
        let a = $ref(0)
        a++ // if block a
      }

      return $$({ a, b, c, d })
    }
    `)
  expect(rootRefs).toStrictEqual(['a', 'b', 'bar'])

  expect(code).toMatch('a.value++ // outer a')
  expect(code).toMatch('b.value++ // outer b')
  expect(code).toMatch('c++ // outer c')

  expect(code).toMatch('a++ // inner a') // shadowed by function arg
  expect(code).toMatch('b.value++ // inner b')
  expect(code).toMatch('c.value++ // inner c') // shadowed by local ref binding

  expect(code).toMatch('c++ // nested c') // shadowed by inline fn arg
  expect(code).toMatch(`d.value++ // nested d`)

  expect(code).toMatch(`a.value++ // if block a`) // if block

  expect(code).toMatch(`bar.value++ // outer bar`)
  // inner bar shadowed by function declaration
  expect(code).toMatch(`bar() // inner bar`)

  expect(code).toMatch(`return ({ a, b, c, d })`)
  assertCode(code)
})

//#4062
test('should not rewrite type identifiers', () => {
  const { code } = transform(
    `const props = defineProps<{msg: string; ids?: string[]}>()
        let ids = $ref([])`,
    {
      parserPlugins: ['typescript'],
    },
  )
  expect(code).not.toMatch('.value')
  assertCode(code)
})

// #4254
test('handle TS casting syntax', () => {
  const { code } = transform(
    `
      let a = $ref(1)
      console.log(a!)
      console.log(a! + 1)
      console.log(a as number)
      console.log((a as number) + 1)
      console.log(<number>a)
      console.log(<number>a + 1)
      console.log(a! + (a as number))
      console.log(a! + <number>a)
      console.log((a as number) + <number>a)
      `,
    {
      parserPlugins: ['typescript'],
    },
  )
  expect(code).toMatch('console.log(a.value!)')
  expect(code).toMatch('console.log(a.value as number)')
  expect(code).toMatch('console.log(<number>a.value)')
  assertCode(code)
})

test('macro import alias and removal', () => {
  const { code } = transform(
    `
    import { $ as fromRefs, $ref } from 'vue/macros'

    let a = $ref(1)
    const { x, y } = fromRefs(useMouse())
    `,
  )
  // should remove imports
  expect(code).not.toMatch(`from 'vue/macros'`)
  expect(code).toMatch(`let a = _ref(1)`)
  expect(code).toMatch(`const __$temp_1 = (useMouse())`)
  assertCode(code)
})

// #6838
test('should not overwrite importing', () => {
  const { code } = transform(
    `
    import { $, $$ } from './foo'
    $('foo')
    $$('bar')
    `,
  )
  assertCode(code)
})

test('should not overwrite existing variables', () => {
  const { code } = transform(
    `
    const $ = () => undefined
    {
      const $$ = () => undefined
      $('foo')
      $$('bar')
    }
    `,
  )
  assertCode(code)
})

// #6838
test('should not overwrite current scope', () => {
  const { code } = transform(
    `
    const fn = () => {
      const $ = () => 'foo'
      const $ref = () => 'bar'
      const $$ = () => 'baz'
      console.log($())
      console.log($ref())
      console.log($$())
    }
    `,
  )
  assertCode(code)
})

test('should unwrap TS node', () => {
  const { code } = transform(
    `
    const bar = $(ref(1))! as number
    const baz = $$(bar)! as Ref<number>
    const qux = (<number>$ref(10)!)
    const { a, b } = $({ a: 'a', b: 'b' })! as any
    `,
    { filename: 'foo.ts' },
  )
  assertCode(code)
})

describe('errors', () => {
  test('$ref w/ destructure', () => {
    expect(() => transform(`let { a } = $ref(1)`)).toThrow(
      `cannot be used with destructure`,
    )
  })

  test('$computed w/ destructure', () => {
    expect(() => transform(`let { a } = $computed(() => 1)`)).toThrow(
      `cannot be used with destructure`,
    )
  })

  test('warn usage in non-init positions', () => {
    expect(() =>
      transform(
        `let bar = $ref(1)
          bar = $ref(2)`,
      ),
    ).toThrow(`$ref can only be used as the initializer`)

    expect(() => transform(`let bar = { foo: $computed(1) }`)).toThrow(
      `$computed can only be used as the initializer`,
    )
  })

  test('not transform the prototype attributes', () => {
    const { code } = transform(`
    const hasOwnProperty = Object.prototype.hasOwnProperty
    const hasOwn = (val, key) => hasOwnProperty.call(val, key)
    `)
    expect(code).not.toMatch('.value')
  })

  test('rest element in $() destructure', () => {
    expect(() => transform(`let { a, ...b } = $(foo())`)).toThrow(
      `does not support rest element`,
    )
    expect(() => transform(`let [a, ...b] = $(foo())`)).toThrow(
      `does not support rest element`,
    )
  })

  test('assignment to constant variable', () => {
    expect(() =>
      transform(`
        const foo = $ref(0)
        foo = 1
      `),
    ).toThrow(`Assignment to constant variable.`)

    expect(() =>
      transform(`
        const [a, b] = $([1, 2])
        a = 1
      `),
    ).toThrow(`Assignment to constant variable.`)

    expect(() =>
      transform(`
        const foo = $ref(0)
        foo++
      `),
    ).toThrow(`Assignment to constant variable.`)

    expect(() =>
      transform(`
      const foo = $ref(0)
      bar = foo
      `),
    ).not.toThrow()
  })
})
