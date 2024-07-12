import * as React from 'react';
import Image from 'next/image';

import { Oqu } from './ui/oqu';

function SemiBold(props: { children: React.ReactNode }) {
  return <b className='font-semibold'>{props.children}</b>;
}

function Link(props: {
  children: React.ReactNode,
  href: string,
}) {
  return (
    <a
      href={props.href}
      className='underline duration-200 ease-in text-emerald-600 hover:text-emerald-700 active:text-emerald-800'
    >
      {props.children}
    </a>
  );
}

function ContactLink(props: {
  iconSrc: string,
  iconAlt: string,
  label: string,
  linkHref: string,
  linkText: string,
}) {
  return (
    <div className='flex items-center'>
      <Image
        src={props.iconSrc}
        alt={props.iconAlt}
        className='mr-1.5'
        width={20}
        height={20}
        priority
      />
      <span>{props.label}:&nbsp;</span>
      <Link href={props.linkHref}>{props.linkText}</Link>
    </div>
  );
}

export default function Home() {
  return (
    <main className="flex flex-col max-w-lg min-w-96 mx-auto px-12 pb-24 pt-24 sm:pt-36">
      <Oqu/>
      <Image
        src="/logo-garden.svg"
        alt="garden"
        className="mt-8"
        width={254}
        height={50}
        priority
      />
      <p className='mt-12'>
        Hello! My name is <SemiBold>Dmytro Taran.</SemiBold> I&nbsp;go by <SemiBold>oqu</SemiBold> online, so that you don’t have to spell my name.
      </p>
      <p className='mt-4'>
        I&nbsp;am a&nbsp;product software engineer. I&nbsp;currently work at&nbsp;a&nbsp;small startup and previously worked at&nbsp;<Link href="https://figma.com">Figma</Link>, <Link href="https://stripe.com">Stripe</Link>, and <Link href="https://aws.amazon.com">AWS</Link>. I&nbsp;aspire to provide people with the tools that propel them towards their goals.
      </p>
      <div className='mt-12 flex flex-col gap-4'>
        <ContactLink
          iconSrc='/icon-mail.svg'
          iconAlt='email icon'
          label="email"
          linkHref="mailto:dmytro.taran@hey.com"
          linkText="dmytro.taran@hey.com"
        />
        <ContactLink
          iconSrc='/icon-linkedin.svg'
          iconAlt='LinkedIn icon'
          label="linkedin"
          linkHref="https://www.linkedin.com/in/dmytrotaran/"
          linkText="dmytrotaran"
        />
        <ContactLink
          iconSrc='/icon-substack.svg'
          iconAlt='Substack icon'
          label="blog"
          linkHref="https://oqugarden.substack.com"
          linkText="oqugarden"
        />
      </div>
    </main>
  );
}
