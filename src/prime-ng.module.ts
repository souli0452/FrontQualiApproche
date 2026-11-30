import { NgModule } from '@angular/core';
import { CommonModule, DatePipe } from '@angular/common';
import { FormsModule, ReactiveFormsModule } from '@angular/forms';
import { AccordionModule } from 'primeng/accordion';
import { AutoCompleteModule } from 'primeng/autocomplete';
import { AvatarModule } from 'primeng/avatar';
import { BadgeModule } from 'primeng/badge';
import { ButtonModule } from 'primeng/button';
import { CardModule } from 'primeng/card';
import { CheckboxModule } from 'primeng/checkbox';
import { ChipModule } from 'primeng/chip';
import { ColorPickerModule } from 'primeng/colorpicker';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { ConfirmPopupModule } from 'primeng/confirmpopup';
import { DataViewModule } from 'primeng/dataview';
import { DatePickerModule } from 'primeng/datepicker';
import { DialogModule } from 'primeng/dialog';
import { DividerModule } from 'primeng/divider';
import { DrawerModule } from 'primeng/drawer';
import { DynamicDialogModule } from 'primeng/dynamicdialog';
import { FieldsetModule } from 'primeng/fieldset';
import { FileUploadModule } from 'primeng/fileupload';
import { FloatLabelModule } from 'primeng/floatlabel';
import { FluidModule } from 'primeng/fluid';
import { IconFieldModule } from 'primeng/iconfield';
import { InputIconModule } from 'primeng/inputicon';
import { InputNumberModule } from 'primeng/inputnumber';
import { InputSwitchModule } from 'primeng/inputswitch';
import { InputTextModule } from 'primeng/inputtext';
import { MenuModule } from 'primeng/menu';
import { MessageModule } from 'primeng/message';
import { MultiSelectModule } from 'primeng/multiselect';
import { OverlayBadgeModule } from 'primeng/overlaybadge';
import { PaginatorModule } from 'primeng/paginator';
import { PanelModule } from 'primeng/panel';
import { PasswordModule } from 'primeng/password';
import { PopoverModule } from 'primeng/popover';
import { ProgressBarModule } from 'primeng/progressbar';
import { ProgressSpinnerModule } from 'primeng/progressspinner';
import { RippleModule } from 'primeng/ripple';
import { SelectModule } from 'primeng/select';
import { SkeletonModule } from 'primeng/skeleton';
import { StepperModule } from 'primeng/stepper';
import { TableModule } from 'primeng/table';
import { TabsModule } from 'primeng/tabs';
import { TagModule } from 'primeng/tag';
import { TextareaModule } from 'primeng/textarea';
import { TimelineModule } from 'primeng/timeline';
import { ToastModule } from 'primeng/toast';
import { ToggleSwitchModule } from 'primeng/toggleswitch';
import { TooltipModule } from 'primeng/tooltip';

/**
 * Modules PrimeNG partagés réellement utilisés dans l'application.
 * Les modules lourds (ChartModule / chart.js, EditorModule / quill) sont importés
 * localement dans les seuls composants qui en ont besoin afin d'alléger le bundle initial.
 */
const PRIMENG_MODULES = [
    CommonModule,
    DatePipe,
    FormsModule,
    ReactiveFormsModule,
    AccordionModule,
    AutoCompleteModule,
    AvatarModule,
    BadgeModule,
    ButtonModule,
    CardModule,
    CheckboxModule,
    ChipModule,
    ColorPickerModule,
    ConfirmDialogModule,
    ConfirmPopupModule,
    DataViewModule,
    DatePickerModule,
    DialogModule,
    DividerModule,
    DrawerModule,
    DynamicDialogModule,
    FieldsetModule,
    FileUploadModule,
    FloatLabelModule,
    FluidModule,
    IconFieldModule,
    InputIconModule,
    InputNumberModule,
    InputSwitchModule,
    InputTextModule,
    MenuModule,
    MessageModule,
    MultiSelectModule,
    OverlayBadgeModule,
    PaginatorModule,
    PanelModule,
    PasswordModule,
    PopoverModule,
    ProgressBarModule,
    ProgressSpinnerModule,
    RippleModule,
    SelectModule,
    SkeletonModule,
    StepperModule,
    TableModule,
    TabsModule,
    TagModule,
    TextareaModule,
    TimelineModule,
    ToastModule,
    ToggleSwitchModule,
    TooltipModule
];

@NgModule({
    imports: PRIMENG_MODULES,
    exports: PRIMENG_MODULES
})
export class NgPrimeModule {}
